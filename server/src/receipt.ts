// Trade receipt: what actually happened onchain, priced with CoinGecko at the moment of the trade.
import { UpstreamError } from './coingecko.js'
import { env } from './env.js'
import { getQuoteSnapshot } from './jupiter.js'
import { ATTRIBUTION, priceAt, tokensMeta } from './market.js'
import { LAMPORTS_PER_SOL, rpcCall, WSOL_MINT } from './solana-rpc.js'
import { BadRequest } from './validate.js'

interface TokenBalance {
  accountIndex: number
  mint: string
  owner?: string
  uiTokenAmount: { amount: string; decimals: number }
}

interface ParsedTx {
  blockTime: number | null
  slot: number
  meta: {
    err: unknown
    fee: number
    preBalances: number[]
    postBalances: number[]
    preTokenBalances?: TokenBalance[]
    postTokenBalances?: TokenBalance[]
  } | null
  transaction: { message: { accountKeys: { pubkey: string; signer: boolean }[] } }
}

export interface Delta {
  mint: string
  amount: number
}

/** Net change per mint for `wallet`, with native SOL folded into the wrapped-SOL mint. Exported for tests. */
export function computeDeltas(tx: ParsedTx, wallet: string) {
  const meta = tx.meta
  if (!meta) throw new BadRequest('Transaction has no metadata yet')
  const keys = tx.transaction.message.accountKeys
  const idx = keys.findIndex((k) => k.pubkey === wallet)
  if (idx < 0) throw new BadRequest('That wallet is not part of this transaction')

  const feePayer = keys[0]?.pubkey
  const sums = new Map<string, { raw: bigint; decimals: number }>()
  const add = (b: TokenBalance, sign: 1n | -1n) => {
    if (b.owner !== wallet) return
    const cur = sums.get(b.mint) ?? { raw: 0n, decimals: b.uiTokenAmount.decimals }
    cur.raw += sign * BigInt(b.uiTokenAmount.amount)
    sums.set(b.mint, cur)
  }
  for (const b of meta.postTokenBalances ?? []) add(b, 1n)
  for (const b of meta.preTokenBalances ?? []) add(b, -1n)

  // Token accounts opened for this wallet in this transaction: their lamports are a refundable deposit, not a trade.
  const preIdx = new Set((meta.preTokenBalances ?? []).filter((b) => b.owner === wallet).map((b) => b.accountIndex))
  let depositLamports = 0
  for (const b of meta.postTokenBalances ?? []) {
    if (b.owner === wallet && !preIdx.has(b.accountIndex) && (meta.preBalances[b.accountIndex] ?? 0) === 0) {
      depositLamports += meta.postBalances[b.accountIndex] ?? 0
    }
  }

  const feeLamports = feePayer === wallet ? meta.fee : 0
  const solLamports = (meta.postBalances[idx] ?? 0) - (meta.preBalances[idx] ?? 0) + feeLamports + depositLamports

  const deltas: Delta[] = []
  for (const [mint, { raw, decimals }] of sums) {
    if (raw !== 0n) deltas.push({ mint, amount: Number(raw) / 10 ** decimals })
  }
  const wsol = deltas.find((d) => d.mint === WSOL_MINT)
  const solUi = solLamports / LAMPORTS_PER_SOL
  if (wsol) wsol.amount += solUi
  else if (Math.abs(solLamports) > 0) deltas.push({ mint: WSOL_MINT, amount: solUi })

  return { deltas: deltas.filter((d) => Math.abs(d.amount) > 1e-12), feeLamports, depositLamports, feePaidByWallet: feePayer === wallet }
}

export async function receipt(signature: string, wallet: string, quoteId?: string) {
  const tx = await rpcCall<ParsedTx | null>(env.solana.mainnetRpcUrl, 'getTransaction', [
    signature,
    { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
  ])
  if (!tx) throw new UpstreamError('Transaction not found yet. It may still be confirming; try again in a few seconds.', 404, 'solana')
  if (tx.meta?.err) {
    return { signature, status: 'failed' as const, error: JSON.stringify(tx.meta.err), explorerUrl: `https://solscan.io/tx/${signature}` }
  }

  const { deltas, feeLamports, depositLamports } = computeDeltas(tx, wallet)
  const sent = deltas.filter((d) => d.amount < 0)
  const received = deltas.filter((d) => d.amount > 0)
  const mints = [...new Set([...deltas.map((d) => d.mint), WSOL_MINT])].slice(0, 30)
  const meta = await tokensMeta(mints)
  const when = tx.blockTime ?? Math.floor(Date.now() / 1000)

  // Market price at the minute of the trade, from CoinGecko's 1-minute candles.
  const priced = await Promise.all(
    mints.map(async (m) => {
      const historical = await priceAt(m, when)
      return [m, historical ?? meta.get(m)?.priceUsd ?? null, historical === null] as const
    }),
  )
  const priceOf = new Map(priced.map(([m, p]) => [m, p]))
  const approximate = priced.some(([m, , approx]) => approx && deltas.some((d) => d.mint === m))

  const line = (d: Delta) => {
    const p = priceOf.get(d.mint) ?? null
    return { mint: d.mint, symbol: meta.get(d.mint)?.symbol ?? '?', amount: Math.abs(d.amount), priceUsd: p, usd: p !== null ? Math.abs(d.amount) * p : null }
  }
  const sentLines = sent.map(line)
  const receivedLines = received.map(line)
  const sumUsd = (xs: { usd: number | null }[]) => (xs.every((x) => x.usd !== null) ? xs.reduce((a, x) => a + (x.usd as number), 0) : null)
  const sentUsd = sumUsd(sentLines)
  const receivedUsd = sumUsd(receivedLines)
  const solPrice = priceOf.get(WSOL_MINT) ?? null

  const executionCostUsd = sentUsd !== null && receivedUsd !== null ? sentUsd - receivedUsd : null
  const networkFeeUsd = solPrice !== null ? (feeLamports / LAMPORTS_PER_SOL) * solPrice : null
  const depositUsd = solPrice !== null ? (depositLamports / LAMPORTS_PER_SOL) * solPrice : null

  // Compare the fill with the quote the user accepted, if we still have it.
  const snap = getQuoteSnapshot(quoteId)
  let vsQuote: { quotedAmount: number; filledAmount: number; differencePct: number } | null = null
  if (snap) {
    const quoted = Number(snap.quote.outAmount) / 10 ** snap.outDecimals
    const filled = received.find((d) => d.mint === snap.quote.outputMint)?.amount
    if (filled !== undefined && quoted > 0) vsQuote = { quotedAmount: quoted, filledAmount: filled, differencePct: (filled / quoted - 1) * 100 }
  }

  return {
    signature,
    status: 'confirmed' as const,
    blockTime: tx.blockTime,
    slot: tx.slot,
    sent: sentLines,
    received: receivedLines,
    costs: {
      aliothFeeUsd: sentUsd !== null ? (sentUsd * env.aliothFeeBps) / 10_000 : null,
      aliothFeeBps: env.aliothFeeBps,
      executionCostUsd,
      executionCostPct: executionCostUsd !== null && sentUsd ? (executionCostUsd / sentUsd) * 100 : null,
      networkFeeUsd,
      networkFeeLamports: feeLamports,
      tokenAccountDepositUsd: depositUsd,
      totalUsd:
        executionCostUsd !== null && networkFeeUsd !== null ? Math.max(0, executionCostUsd) + networkFeeUsd + (depositUsd ?? 0) : null,
    },
    vsQuote,
    priceSource: approximate ? 'CoinGecko current price (no 1-minute candle at trade time)' : 'CoinGecko 1-minute candle at trade time',
    explorerUrl: `https://solscan.io/tx/${signature}`,
    attribution: ATTRIBUTION,
  }
}
