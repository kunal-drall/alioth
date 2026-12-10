// Quotes and swap transactions from Jupiter, with every cost itemized against CoinGecko's market price.
import { randomUUID } from 'node:crypto'
import { UpstreamError } from './coingecko.js'
import { env } from './env.js'
import { ATTRIBUTION, tokensMeta } from './market.js'
import { LAMPORTS_PER_SOL, rpcCall, TOKEN_ACCOUNT_RENT_LAMPORTS, WSOL_MINT } from './solana-rpc.js'
import { BadRequest } from './validate.js'

interface JupiterQuote {
  inputMint: string
  inAmount: string
  outputMint: string
  outAmount: string
  otherAmountThreshold: string
  slippageBps: number
  priceImpactPct: string
  routePlan: { percent: number; swapInfo: { label?: string } }[]
}

interface QuoteSnapshot {
  quote: JupiterQuote
  wallet: string | null
  createdAt: number
  outDecimals: number
  inDecimals: number
}

const QUOTE_TTL_MS = 10 * 60_000
const PRIORITY_FEE_CAP_LAMPORTS = 200_000
const snapshots = new Map<string, QuoteSnapshot>()

function sweepSnapshots() {
  const cutoff = Date.now() - QUOTE_TTL_MS
  for (const [id, s] of snapshots) if (s.createdAt < cutoff) snapshots.delete(id)
}

export function getQuoteSnapshot(id: string | undefined): QuoteSnapshot | undefined {
  return id ? snapshots.get(id) : undefined
}

async function jup<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  if (init?.body) headers['content-type'] = 'application/json'
  if (env.jupiter.apiKey) headers['x-api-key'] = env.jupiter.apiKey
  const res = await fetch(env.jupiter.baseUrl + path, { ...init, headers, signal: AbortSignal.timeout(15_000) })
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200)
    throw new UpstreamError(`Jupiter ${res.status}: ${detail}`, res.status === 400 ? 400 : 502, 'jupiter')
  }
  return (await res.json()) as T
}

async function hasTokenAccount(wallet: string, mint: string): Promise<boolean | null> {
  if (mint === WSOL_MINT) return true // native SOL needs no token account
  try {
    const res = await rpcCall<{ value: unknown[] }>(env.solana.mainnetRpcUrl, 'getTokenAccountsByOwner', [
      wallet,
      { mint },
      { encoding: 'jsonParsed', commitment: 'confirmed' },
    ])
    return res.value.length > 0
  } catch {
    return null // unknown: the quote still works, the deposit line just says "may apply"
  }
}

export interface QuoteRequest {
  inputMint: string
  outputMint: string
  /** Amount of the input token in its smallest unit. */
  amount: string
  slippageBps: number
  wallet: string | null
}

export async function quote(req: QuoteRequest) {
  if (req.inputMint === req.outputMint) throw new BadRequest('inputMint and outputMint must differ')
  sweepSnapshots()

  const params = new URLSearchParams({
    inputMint: req.inputMint,
    outputMint: req.outputMint,
    amount: req.amount,
    slippageBps: String(req.slippageBps),
    restrictIntermediateTokens: 'true',
  })
  const mints = [...new Set([req.inputMint, req.outputMint, WSOL_MINT])]
  const [q, meta, accountExists] = await Promise.all([
    jup<JupiterQuote>(`/quote?${params}`),
    tokensMeta(mints),
    req.wallet ? hasTokenAccount(req.wallet, req.outputMint) : Promise.resolve(null),
  ])

  const inMeta = meta.get(req.inputMint)
  const outMeta = meta.get(req.outputMint)
  const solPrice = meta.get(WSOL_MINT)?.priceUsd ?? null
  const inDec = inMeta?.decimals ?? (req.inputMint === WSOL_MINT ? 9 : null)
  const outDec = outMeta?.decimals ?? (req.outputMint === WSOL_MINT ? 9 : null)
  if (inDec === null || outDec === null) throw new BadRequest('Token decimals unavailable for this pair')

  const inUi = Number(q.inAmount) / 10 ** inDec
  const outUi = Number(q.outAmount) / 10 ** outDec
  const minOutUi = Number(q.otherAmountThreshold) / 10 ** outDec
  const pIn = inMeta?.priceUsd ?? null
  const pOut = outMeta?.priceUsd ?? null

  const inUsd = pIn !== null ? inUi * pIn : null
  const outUsdAtMarket = pOut !== null ? outUi * pOut : null
  // Everything the route costs you vs CoinGecko's market price: pool fees, price impact and spread together.
  const executionCostUsd = inUsd !== null && outUsdAtMarket !== null ? inUsd - outUsdAtMarket : null
  const aliothFeeUsd = inUsd !== null ? (inUsd * env.aliothFeeBps) / 10_000 : null

  // Network fee: 5,000 lamports base fee plus a priority fee capped at PRIORITY_FEE_CAP_LAMPORTS.
  const networkFeeMaxLamports = 5_000 + PRIORITY_FEE_CAP_LAMPORTS
  const networkFeeMaxUsd = solPrice !== null ? (networkFeeMaxLamports / LAMPORTS_PER_SOL) * solPrice : null
  const depositUsd =
    accountExists === false && solPrice !== null ? (TOKEN_ACCOUNT_RENT_LAMPORTS / LAMPORTS_PER_SOL) * solPrice : accountExists === null ? null : 0

  const quoteId = randomUUID()
  snapshots.set(quoteId, { quote: q, wallet: req.wallet, createdAt: Date.now(), inDecimals: inDec, outDecimals: outDec })

  const route = [...new Set(q.routePlan.map((r) => r.swapInfo.label).filter((x): x is string => Boolean(x)))]
  return {
    quoteId,
    input: { mint: req.inputMint, symbol: inMeta?.symbol ?? '?', amount: inUi, usd: inUsd, priceUsd: pIn },
    output: {
      mint: req.outputMint,
      symbol: outMeta?.symbol ?? '?',
      amount: outUi,
      minAmount: minOutUi,
      usdAtMarket: outUsdAtMarket,
      priceUsd: pOut,
      amountAtMarketPrice: inUsd !== null && pOut ? inUsd / pOut : null,
    },
    costs: {
      aliothFeeBps: env.aliothFeeBps,
      aliothFeeUsd,
      executionCostUsd,
      executionCostPct: executionCostUsd !== null && inUsd ? (executionCostUsd / inUsd) * 100 : null,
      priceImpactPct: Number(q.priceImpactPct) * 100,
      networkFeeMaxUsd,
      networkFeeMaxLamports,
      tokenAccountDepositUsd: depositUsd,
      tokenAccountDepositNote:
        accountExists === false
          ? `First time holding ${outMeta?.symbol ?? 'this token'}: a refundable deposit opens your token account.`
          : accountExists === null
            ? 'A refundable token account deposit may apply.'
            : null,
      totalMaxUsd:
        executionCostUsd !== null && aliothFeeUsd !== null && networkFeeMaxUsd !== null
          ? Math.max(0, executionCostUsd) + aliothFeeUsd + networkFeeMaxUsd + (depositUsd ?? 0)
          : null,
    },
    slippageBps: q.slippageBps,
    route,
    expiresInSeconds: 30,
    sources: { prices: ATTRIBUTION, route: 'Jupiter' },
    attribution: ATTRIBUTION,
  }
}


export async function buildSwap(quoteId: string, wallet: string) {
  const snap = snapshots.get(quoteId)
  if (!snap) throw new BadRequest('Quote expired. Get a new quote.')
  if (Date.now() - snap.createdAt > 60_000) throw new BadRequest('Quote is older than 60 seconds. Get a new quote.')
  const res = await jup<{ swapTransaction: string; lastValidBlockHeight: number; prioritizationFeeLamports?: number; computeUnitLimit?: number }>(
    '/swap',
    {
      method: 'POST',
      body: JSON.stringify({
        quoteResponse: snap.quote,
        userPublicKey: wallet,
        wrapAndUnwrapSol: true,
        dynamicComputeUnitLimit: true,
        prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: PRIORITY_FEE_CAP_LAMPORTS, priorityLevel: 'medium' } },
      }),
    },
  )
  return {
    quoteId,
    transaction: res.swapTransaction,
    lastValidBlockHeight: res.lastValidBlockHeight,
    priorityFeeLamports: res.prioritizationFeeLamports ?? null,
    cluster: 'mainnet',
  }
}
