// Practice trades on devnet. Users sign a memo that records a paper trade at CoinGecko's live price;
// Alioth pays the network fee, so a brand-new wallet with no SOL can complete the flow.
// The memo history onchain *is* the practice portfolio: nothing is stored on the server.
import { createHash, randomUUID } from 'node:crypto'
import {
  address,
  type Address,
  type Blockhash,
  getPublicKeyFromAddress,
  verifySignature,
  appendTransactionMessageInstruction,
  assertIsFullySignedTransaction,
  compileTransaction,
  createKeyPairSignerFromBytes,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getSignatureFromTransaction,
  getTransactionDecoder,
  isSolanaError,
  type KeyPairSigner,
  partiallySignTransaction,
  pipe,
  type Signature,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  SOLANA_ERROR__TRANSACTION_ERROR__ALREADY_PROCESSED,
  SOLANA_ERROR__TRANSACTION_ERROR__BLOCKHASH_NOT_FOUND,
  SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_FEE,
} from '@solana/kit'
import { getAddMemoInstruction } from '@solana-program/memo'
import { hasSeekerGenesisToken } from '@solana-mobile/skr-genesis-token'
import { strategyUnit, strategyWallets } from './autopilot.js'
import { cached, forget } from './cache.js'
import { UpstreamError } from './coingecko.js'
import { env } from './env.js'
import { ATTRIBUTION, logos, prices, tokensMeta } from './market.js'
import { rpcCall } from './solana-rpc.js'
import { BadRequest } from './validate.js'

export const MEMO_TAG = 'alioth:v1'
const ORDER_TTL_MS = 2 * 60_000
// Each practice trade costs the sponsor about 0.000005 devnet SOL, so these limits only stop abuse.
const DAILY_LIMIT_PER_WALLET = 200
// Seeker perk: wallets holding a Seeker Genesis Token get 10x the daily practice trades.
export const DAILY_LIMIT_SEEKER = 2_000
// New wallets cost nothing to make, so the per-wallet limit alone can't protect the fee wallet: cap the whole server too.
const DAILY_SPONSORED_TRADES = 20_000

/** SGT ownership on mainnet, cached for an hour. The limit is only counted after the wallet signs, so the address is proven. */
export function isSeeker(wallet: string): Promise<boolean> {
  return cached(`sgt:${wallet}`, 60 * 60_000, () => hasSeekerGenesisToken(createSolanaRpc(env.solana.mainnetRpcUrl), address(wallet))).catch(() => false)
}

let sponsorPromise: Promise<KeyPairSigner> | null = null
export function sponsor(): Promise<KeyPairSigner> {
  if (!env.solana.devnetSponsorSecretKey) throw new BadRequest('Practice mode is not configured on this server (DEVNET_SPONSOR_SECRET_KEY).')
  sponsorPromise ??= (() => {
    const bytes = Uint8Array.from(JSON.parse(env.solana.devnetSponsorSecretKey) as number[])
    if (bytes.length !== 64) throw new Error('DEVNET_SPONSOR_SECRET_KEY must be a 64-byte JSON array')
    return createKeyPairSignerFromBytes(bytes)
  })()
  return sponsorPromise
}

export const devnet = () => createSolanaRpc(env.solana.devnetRpcUrl)

/** A token symbol safe to put in a memo. */
export const memoSymbol = (symbol: string) => symbol.replace(/[^A-Za-z0-9.$_-]/g, '').slice(0, 20) || 'TOKEN'

/** Waits up to 15 seconds for devnet to confirm a transaction; throws if it failed. */
export async function waitForConfirmation(signature: Signature): Promise<'confirmed' | 'submitted'> {
  const rpc = devnet()
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 750))
    // A status read that fails (rate limit, network) says nothing about the trade, which is already sent: keep
    // waiting, and at worst report it as submitted rather than as an error the user would answer by trading again.
    const s = await rpc
      .getSignatureStatuses([signature])
      .send()
      .then((r) => r.value[0], () => undefined)
    if (s?.err) throw new UpstreamError(`Practice transaction failed: ${JSON.stringify(s.err)}`, 502, 'solana')
    if (s?.confirmationStatus === 'confirmed' || s?.confirmationStatus === 'finalized') return 'confirmed'
  }
  return 'submitted'
}

interface PendingOrder {
  wallet: string
  messageHash: string
  createdAt: number
  memo: string
}
const pending = new Map<string, PendingOrder>()
const dailyCount = new Map<string, { day: string; count: number }>()
let sponsoredToday = { day: '', count: 0 }
const utcDay = () => new Date().toISOString().slice(0, 10)

function countTrade(wallet: string) {
  const today = utcDay()
  const used = dailyCount.get(wallet)
  dailyCount.set(wallet, { day: today, count: used && used.day === today ? used.count + 1 : 1 })
  sponsoredToday = { day: today, count: sponsoredToday.day === today ? sponsoredToday.count + 1 : 1 }
}

/** Devnet SOL left in the fee wallet, for /health. Null when unknown. */
export function sponsorBalanceSol(): Promise<number | null> {
  return cached('sponsor-balance', 60_000, async () => {
    const { value } = await devnet()
      .getBalance((await sponsor()).address)
      .send()
    return Number(value) / 1e9
  }).catch(() => null)
}

type SubmitResult = Awaited<ReturnType<typeof sendOrder>>
/**
 * Orders already submitted, kept so the app can safely retry: a phone that loses the response
 * (or the connection) sends the same signed transaction again and gets the same result back.
 */
const submitted = new Map<string, { signedBase64: string; at: number; result: Promise<SubmitResult> }>()

function sweep() {
  const cutoff = Date.now() - ORDER_TTL_MS
  for (const [id, o] of pending) if (o.createdAt < cutoff) pending.delete(id)
  for (const [id, o] of submitted) if (o.at < cutoff) submitted.delete(id)
}

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

export interface PracticeTrade {
  signature: string
  side: 'buy' | 'sell'
  mint: string
  symbol: string
  quantity: number
  priceUsd: number
  blockTime: number | null
  /** Why an autopilot strategy made the trade, from its memo. */
  reason?: string
}

/** The plain-language reason an autopilot memo starts with. Exported for tests. */
export function memoReason(memo: string | null | undefined): string | null {
  return memo?.match(/Autopilot [^:|]{1,40}: ([^|]{1,300}) \| alioth:v1\|/)?.[1] ?? null
}

/** Parse a memo written by `buildOrder`. Exported for tests. */
export function parseMemo(memo: string | null | undefined): (Omit<PracticeTrade, 'signature' | 'blockTime'> & { wallet: string | null }) | null {
  if (!memo) return null
  const m = memo.match(
    /alioth:v1\|(buy|sell)\|([1-9A-HJ-NP-Za-km-z]{32,44}|0x[0-9a-f]{40})\|([0-9.eE+-]+)\|([0-9.eE+-]+)\|([^|\]"]{1,20})(?:\|([1-9A-HJ-NP-Za-km-z]{32,44}))?/,
  )
  if (!m) return null
  const quantity = Number(m[3])
  const priceUsd = Number(m[4])
  if (!Number.isFinite(quantity) || !Number.isFinite(priceUsd) || quantity <= 0 || priceUsd <= 0) return null
  // Memos since the league launched also name the wallet (it is a signer either way). A 0x token is on Base.
  // Servers before 0.4.0 can't match a 0x address, so they skip Base trades instead of misreading them.
  return { side: m[1] as 'buy' | 'sell', mint: m[2]!, quantity, priceUsd, symbol: m[5]!, wallet: m[6] ?? null }
}

// signature -> the wallet that signed a practice trade Alioth's fee wallet paid for, or null when the fee wallet did
// not pay. Transactions never change, so answers are kept for good.
const tradeSigners = new Map<string, string | null>()

/**
 * getSignaturesForAddress lists every transaction that merely mentions a wallet, so anyone could post a memo that
 * looks like a practice trade with a made-up price. A trade is genuine only when Alioth's fee wallet paid for it:
 * then the server built it at CoinGecko's price and the wallet signed exactly that message (see cosign).
 * Returns the signing wallet, null for a look-alike, or undefined when devnet couldn't say (try again later).
 */
export async function tradeSigner(signature: string): Promise<string | null | undefined> {
  if (tradeSigners.has(signature)) return tradeSigners.get(signature)
  const sponsorAddress = (await sponsor()).address
  const tx = await rpcCall<{ transaction: { message: { accountKeys: { pubkey: string; signer: boolean }[] } } } | null>(
    env.solana.devnetRpcUrl,
    'getTransaction',
    [signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }],
  ).catch(() => undefined)
  if (!tx) return undefined // RPC failed, or not visible yet: not cached, ask again next time
  const keys = tx.transaction.message.accountKeys
  const genuine = keys[0]?.pubkey === sponsorAddress && keys[0]?.signer
  const wallet = genuine ? (keys.find((k) => k.signer && k.pubkey !== sponsorAddress)?.pubkey ?? null) : null
  tradeSigners.set(signature, wallet)
  return wallet
}

const historyKey = (wallet: string) => `practice-history:${wallet}`

/** Up to the 3,000 most recent practice trades of a wallet, oldest first. Cached briefly; a new trade clears it. */
export function history(wallet: string): Promise<PracticeTrade[]> {
  return cached(historyKey(wallet), 10_000, () => loadHistory(wallet))
}

async function loadHistory(wallet: string): Promise<PracticeTrade[]> {
  type Sig = { signature: string; memo: string | null; err: unknown; blockTime: number | null }
  const sigs: Sig[] = []
  let before: string | undefined
  for (let page = 0; page < 3; page++) {
    const batch = await rpcCall<Sig[]>(env.solana.devnetRpcUrl, 'getSignaturesForAddress', [
      wallet,
      { limit: 1000, commitment: 'confirmed', ...(before ? { before } : {}) },
    ])
    sigs.push(...batch)
    if (batch.length < 1000) break
    before = batch[batch.length - 1]!.signature
  }
  const candidates = sigs.flatMap((s) => {
    const parsed = s.err ? null : parseMemo(s.memo)
    return parsed && (!parsed.wallet || parsed.wallet === wallet) ? [{ s, parsed }] : []
  })
  // Keep only trades the fee wallet paid for and this wallet signed. A few at a time, for the public RPC's limits.
  const signers: (string | null | undefined)[] = []
  for (let i = 0; i < candidates.length; i += 4) {
    signers.push(
      ...(await Promise.all(
        candidates.slice(i, i + 4).map(async ({ s }) => (await tradeSigner(s.signature)) ?? (await new Promise((r) => setTimeout(r, 500)).then(() => tradeSigner(s.signature)))),
      )),
    )
  }
  if (signers.includes(undefined)) throw new UpstreamError('Devnet is busy, so practice trades could not be checked. Try again in a moment.', 503, 'solana')
  const trades: PracticeTrade[] = []
  candidates.forEach(({ s, parsed }, i) => {
    if (signers[i] !== wallet) return
    const { wallet: _w, ...trade } = parsed
    const reason = memoReason(s.memo)
    trades.push({ ...trade, signature: s.signature, blockTime: s.blockTime, ...(reason ? { reason } : {}) })
  })
  return trades.reverse() // oldest first
}

/** Average-cost positions from a trade list. Exported for tests. */
export function positionsFrom(trades: PracticeTrade[]) {
  const pos = new Map<string, { mint: string; symbol: string; quantity: number; costUsd: number; realizedUsd: number }>()
  for (const t of trades) {
    const p = pos.get(t.mint) ?? { mint: t.mint, symbol: t.symbol, quantity: 0, costUsd: 0, realizedUsd: 0 }
    if (t.side === 'buy') {
      p.quantity += t.quantity
      p.costUsd += t.quantity * t.priceUsd
    } else {
      const qty = Math.min(t.quantity, p.quantity)
      const avg = p.quantity > 0 ? p.costUsd / p.quantity : 0
      p.realizedUsd += qty * (t.priceUsd - avg)
      p.quantity -= qty
      p.costUsd -= qty * avg
    }
    pos.set(t.mint, p)
  }
  return [...pos.values()]
}

export async function portfolio(wallet: string) {
  const [trades, funds] = await Promise.all([history(wallet), strategyWallets()])
  const positions = positionsFrom(trades)
  const open = positions.filter((p) => p.quantity > 1e-12)
  const tokens = open.filter((p) => !funds.has(p.mint)).map((p) => p.mint)
  const [live, logoByMint] = await Promise.all([
    tokens.length ? prices(tokens.slice(0, 100)).then((r) => r.prices) : Promise.resolve({} as Awaited<ReturnType<typeof prices>>['prices']),
    logos(tokens),
  ])
  // Money put into an autopilot strategy is valued at the strategy's unit price.
  for (const p of open) {
    if (funds.has(p.mint)) live[p.mint] = { usd: (await strategyUnit(p.mint))?.priceUsd ?? null, change24hPct: null }
  }
  const rows = positions.map((p) => {
    const price = live[p.mint]?.usd ?? null
    const valueUsd = price !== null ? p.quantity * price : null
    return {
      ...p,
      autopilot: funds.has(p.mint) ? { id: funds.get(p.mint)!.id, name: funds.get(p.mint)!.name } : null,
      image: logoByMint.get(p.mint) ?? null,
      priceUsd: price,
      valueUsd,
      avgCostUsd: p.quantity > 0 ? p.costUsd / p.quantity : null,
      unrealizedUsd: valueUsd !== null ? valueUsd - p.costUsd : null,
    }
  })
  return {
    cluster: 'devnet',
    trades: trades.slice(-50).reverse(),
    positions: rows,
    totals: {
      valueUsd: rows.reduce((a, r) => a + (r.valueUsd ?? 0), 0),
      unrealizedUsd: rows.reduce((a, r) => a + (r.unrealizedUsd ?? 0), 0),
      realizedUsd: rows.reduce((a, r) => a + r.realizedUsd, 0),
    },
    attribution: ATTRIBUTION,
  }
}

/** Unsigned v0 memo transaction: Alioth pays the fee, the user's wallet must co-sign. Exported for tests. */
export function buildPracticeTransaction(input: {
  feePayer: Address
  wallet: string
  memo: string
  blockhash: { blockhash: Blockhash; lastValidBlockHeight: bigint }
}) {
  const user = createNoopSigner(address(input.wallet))
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(input.feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(input.blockhash, m),
    (m) => appendTransactionMessageInstruction(getAddMemoInstruction({ memo: input.memo, signers: [user] }), m),
  )
  return compileTransaction(message)
}

export const messageHash = (tx: { messageBytes: Uint8Array | ArrayLike<number> }) => sha256(new Uint8Array(tx.messageBytes))

/**
 * Check the wallet signed exactly the transaction we built (same fee payer, memo and blockhash),
 * then add the sponsor's signature. Exported for tests.
 */
export async function cosign(signedBase64: string, order: { wallet: string; messageHash: string }, payer: KeyPairSigner) {
  let tx
  try {
    tx = getTransactionDecoder().decode(getBase64Encoder().encode(signedBase64))
  } catch {
    throw new BadRequest('Could not decode the signed transaction')
  }
  if (messageHash(tx) !== order.messageHash) throw new BadRequest('Signed transaction does not match the order')
  const userSig = tx.signatures[order.wallet as keyof typeof tx.signatures]
  if (!userSig) throw new BadRequest('The wallet did not sign the transaction')
  const valid = await verifySignature(await getPublicKeyFromAddress(address(order.wallet)), userSig, tx.messageBytes)
  if (!valid) throw new BadRequest('The wallet signature is invalid')
  const signed = await partiallySignTransaction([payer.keyPair], tx)
  assertIsFullySignedTransaction(signed)
  return signed
}

export async function buildOrder(input: { wallet: string; mint: string; side: 'buy' | 'sell'; usdAmount: number }) {
  sweep()
  const today = utcDay()
  if (sponsoredToday.day === today && sponsoredToday.count >= DAILY_SPONSORED_TRADES) {
    throw new UpstreamError('Practice mode is full for today. Try again tomorrow (UTC).', 503, 'solana')
  }
  const used = dailyCount.get(input.wallet)
  // Orders waiting for a signature count too, so a pile of unsigned orders can't go past the limit.
  let waiting = 0
  for (const o of pending.values()) if (o.wallet === input.wallet) waiting++
  const count = (used && used.day === today ? used.count : 0) + waiting
  if (count >= DAILY_LIMIT_PER_WALLET) {
    const seeker = await isSeeker(input.wallet)
    if (!seeker) throw new BadRequest(`Daily practice limit (${DAILY_LIMIT_PER_WALLET}) reached. Seeker Genesis Token holders get ${DAILY_LIMIT_SEEKER}. Try again tomorrow.`)
    if (count >= DAILY_LIMIT_SEEKER) throw new BadRequest('Daily practice limit reached. Try again tomorrow.')
  }

  // An autopilot strategy's wallet in place of a token puts practice money into the strategy, at its unit price.
  const unit = await strategyUnit(input.mint)
  const meta = unit ?? (await tokensMeta([input.mint])).get(input.mint)
  if (!meta?.priceUsd) throw new BadRequest('No CoinGecko price for this token right now.')
  let quantity = input.usdAmount / meta.priceUsd
  let usdAmount = input.usdAmount
  const symbol = memoSymbol(meta.symbol)

  if (input.side === 'sell') {
    const held = positionsFrom(await history(input.wallet)).find((p) => p.mint === input.mint)?.quantity ?? 0
    // Selling everything: the price can move a little between the app's screen and this order.
    if (quantity > held && quantity <= held * 1.01) {
      quantity = held
      usdAmount = held * meta.priceUsd
    }
    if (held + 1e-9 < quantity) throw new BadRequest(`You hold ${held.toPrecision(6)} ${symbol} in practice mode; that sell is larger.`)
  }

  const qty = Number(quantity.toPrecision(10))
  const px = Number(meta.priceUsd.toPrecision(10))
  const verb = input.side === 'buy' ? 'Buy' : 'Sell'
  const source = unit ? 'autopilot value at CoinGecko prices' : 'CoinGecko'
  const memo = `Alioth practice: ${verb} $${usdAmount.toFixed(2)} of ${symbol} at $${px} (${source}) | ${MEMO_TAG}|${input.side}|${input.mint}|${qty}|${px}|${symbol}|${input.wallet}`

  const payer = await sponsor()
  const { value: blockhash } = await devnet().getLatestBlockhash({ commitment: 'confirmed' }).send()
  const tx = buildPracticeTransaction({ feePayer: payer.address, wallet: input.wallet, memo, blockhash })
  const orderId = randomUUID()
  pending.set(orderId, { wallet: input.wallet, messageHash: messageHash(tx), createdAt: Date.now(), memo })

  return {
    orderId,
    cluster: 'devnet' as const,
    // Unsigned v0 transaction: the wallet adds the user's signature, then the app posts it back to /submit.
    transaction: getBase64EncodedWireTransaction(tx),
    feePayer: payer.address,
    summary: { side: input.side, symbol, mint: input.mint, quantity: qty, priceUsd: px, usdAmount: Number(usdAmount.toFixed(2)) },
    memo,
    attribution: ATTRIBUTION,
  }
}

export async function submitOrder(orderId: string, signedBase64: string): Promise<SubmitResult> {
  const earlier = submitted.get(orderId)
  if (earlier) {
    if (earlier.signedBase64 !== signedBase64) throw new BadRequest('This practice order was already sent. Start again.')
    return earlier.result
  }
  const order = pending.get(orderId)
  if (!order) throw new BadRequest('Practice order expired. Start again.')
  pending.delete(orderId) // one submission per order

  const result = sendOrder(order, signedBase64)
  submitted.set(orderId, { signedBase64, at: Date.now(), result })
  // After a failure the order can be sent again: resending the same signed transaction can't
  // record it twice, because Solana rejects a duplicate signature.
  result.catch(() => {
    submitted.delete(orderId)
    pending.set(orderId, order)
  })
  return result
}

async function sendOrder(order: PendingOrder, signedBase64: string) {
  const payer = await sponsor()
  const signed = await cosign(signedBase64, order, payer)
  const signature = getSignatureFromTransaction(signed)

  try {
    await devnet().sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
  } catch (err) {
    // "Already processed" means an earlier attempt of this same transaction landed: report it like a success.
    if (!errorCodes(err).includes(SOLANA_ERROR__TRANSACTION_ERROR__ALREADY_PROCESSED)) throw sendError(err)
  }
  countTrade(order.wallet)

  // Wait briefly for confirmation so the app can show a final state.
  const status = await waitForConfirmation(signature)
  forget(historyKey(order.wallet))

  return { signature, status, cluster: 'devnet' as const, explorerUrl: `https://explorer.solana.com/tx/${signature}?cluster=devnet`, sponsoredBy: payer.address }
}

/** Solana error codes of an error and its causes. */
function errorCodes(err: unknown): number[] {
  const codes: number[] = []
  let e: unknown = err
  for (let i = 0; i < 4 && e; i++) {
    if (isSolanaError(e)) codes.push(e.context.__code)
    e = (e as { cause?: unknown }).cause
  }
  return codes
}

/** A plain answer for a practice trade devnet refused, instead of a generic server error. */
function sendError(err: unknown): Error {
  const codes = errorCodes(err)
  if (codes.includes(SOLANA_ERROR__TRANSACTION_ERROR__BLOCKHASH_NOT_FOUND)) {
    // A blockhash lasts about a minute; the wallet prompt was open longer than that.
    return new BadRequest('This practice order expired while the wallet was open. Place it again.')
  }
  if (codes.includes(SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_FEE)) {
    console.error('[practice] the fee wallet is out of devnet SOL')
    return new UpstreamError('Practice mode is paused while Alioth tops up its devnet fee wallet. Try again later.', 503, 'solana')
  }
  console.warn('[practice] send failed', codes, err instanceof Error ? err.message : err)
  return new UpstreamError('Devnet did not take the practice trade. Try again in a moment.', 502, 'solana')
}

/** Seeker perks for a wallet, as enforced by this server. */
export async function perks(wallet: string) {
  const seeker = await isSeeker(wallet)
  const used = dailyCount.get(wallet)
  const today = utcDay()
  return {
    seekerGenesisToken: seeker,
    practiceDailyLimit: seeker ? DAILY_LIMIT_SEEKER : DAILY_LIMIT_PER_WALLET,
    practiceDailyLimitStandard: DAILY_LIMIT_PER_WALLET,
    practiceDailyLimitSeeker: DAILY_LIMIT_SEEKER,
    practiceUsedToday: used && used.day === today ? used.count : 0,
    aliothFeeBps: env.aliothFeeBps,
  }
}
