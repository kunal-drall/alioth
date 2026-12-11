// Autopilot: rule-based strategies that trade practice money by themselves, so you can compare them with your own
// picks. Each strategy has its own devnet wallet, derived from the fee wallet's key (no new secret), and records every
// trade as a practice memo that says why, at CoinGecko's live price. As with every practice trade, the chain is the
// record: holdings, cash and value are rebuilt from the memos, and the strategies play in the weekly league.
// No bots that front-run launches and no bundling: the rules only use CoinGecko data and Alioth's own check.
import { createHmac } from 'node:crypto'
import {
  assertIsFullySignedTransaction,
  createKeyPairSignerFromPrivateKeyBytes,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  type KeyPairSigner,
  partiallySignTransaction,
} from '@solana/kit'
import { cached } from './cache.js'
import { env } from './env.js'
import { ATTRIBUTION, logos, type Network, preTradeCheck, prices, trending } from './market.js'
import {
  buildPracticeTransaction,
  devnet,
  history,
  MEMO_TAG,
  memoSymbol,
  positionsFrom,
  type PracticeTrade,
  sponsor,
  waitForConfirmation,
} from './practice.js'
import { BadRequest } from './validate.js'

/** Each strategy starts with this much practice money, in as many units, so a unit starts at $1. */
export const START_USD = 10_000
const MIN_TRADE_USD = 25

export type StrategyId = 'trend-picker' | 'base-trend-picker' | 'steady-mix'

export interface Strategy {
  id: StrategyId
  name: string
  /** The holding's symbol when you put practice money into the strategy. */
  symbol: string
  summary: string
  rules: string[]
}

// Trend picker settings.
const SLOTS = 5
const SLOT_SHARE = 0.18
const CANDIDATES = 10
const TRENDING_KEEP = 20
/** Majors and stablecoins aren't what a trend picker is for, on either network. */
const NOT_TRENDS = new Set(['SOL', 'WSOL', 'ETH', 'WETH', 'USDC', 'USDT', 'USDBC', 'DAI', 'USDS', 'PYUSD', 'EURC', 'CBBTC', 'WBTC', 'JITOSOL', 'MSOL', 'JUPSOL', 'CBETH', 'WSTETH'])

// Steady mix: SOL that earns staking rewards, USDC that earns lending interest, and the S&P 500. Each token's price
// already includes what it earns, so CoinGecko's prices show the yield without a separate calculation.
const MIX = [
  { mint: 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', symbol: 'JitoSOL', what: 'staked SOL', target: 40 },
  { mint: '9BEcn9aPEmhSPbPQeFGjidRiEKki46fVQDyPpSQXPA2D', symbol: 'jlUSDC', what: 'USDC lent on Jupiter Lend', target: 30 },
  { mint: 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W', symbol: 'SPYx', what: 'the S&P 500 xStock', target: 30 },
] as const
const DRIFT_POINTS = 5

export const STRATEGIES: Strategy[] = [
  {
    id: 'trend-picker',
    name: 'Trend picker',
    symbol: 'TRENDPICKER',
    summary: 'Buys what’s trending on Solana, but only tokens that pass Alioth’s check.',
    rules: [
      'Once a day, reads CoinGecko’s 24-hour trending list for Solana, skipping SOL and stablecoins.',
      `Runs Alioth’s check on the top ${CANDIDATES} and buys up to ${SLOTS} that look standard, ${SLOT_SHARE * 100}% of the money each.`,
      `Sells a token when it leaves the top ${TRENDING_KEEP} or Alioth’s check rates it high risk.`,
      'Keeps the rest in cash when fewer tokens pass.',
    ],
  },
  {
    id: 'base-trend-picker',
    name: 'Base trend picker',
    symbol: 'BASETRENDPICKER',
    summary: 'The same rules on Base: trending tokens that pass Alioth’s check.',
    rules: [
      'Once a day, reads CoinGecko’s 24-hour trending list for Base, skipping ETH and stablecoins.',
      `Runs Alioth’s check on the top ${CANDIDATES} and buys up to ${SLOTS} that look standard, ${SLOT_SHARE * 100}% of the money each.`,
      `Sells a token when it leaves the top ${TRENDING_KEEP} or Alioth’s check rates it high risk.`,
      'Keeps the rest in cash when fewer tokens pass.',
    ],
  },
  {
    id: 'steady-mix',
    name: 'Steady mix',
    symbol: 'STEADYMIX',
    summary: 'Staked SOL, USDC earning interest and the S&P 500, kept in fixed shares.',
    rules: [
      `Holds ${MIX.map((m) => `${m.target}% ${m.symbol} (${m.what})`).join(', ')}.`,
      `Checks once a day and rebalances when a part drifts more than ${DRIFT_POINTS} points from its share.`,
    ],
  },
]

export const STRATEGY_IDS = STRATEGIES.map((s) => s.id)

// ---------- Wallets ----------

const signers = new Map<string, Promise<KeyPairSigner>>()
/** Exported for a local test that records from a throwaway id. */
export function strategySigner(id: string): Promise<KeyPairSigner> {
  if (!env.solana.devnetSponsorSecretKey) throw new BadRequest('Practice mode is not configured on this server (DEVNET_SPONSOR_SECRET_KEY).')
  let signer = signers.get(id)
  if (!signer) {
    const seed = createHmac('sha256', env.solana.devnetSponsorSecretKey).update(`alioth-autopilot:${id}`).digest()
    signer = createKeyPairSignerFromPrivateKeyBytes(new Uint8Array(seed))
    signers.set(id, signer)
  }
  return signer
}

let walletMap: Promise<Map<string, Strategy>> | null = null
/** Strategy wallet address -> strategy. Empty when practice mode isn't configured. */
export function strategyWallets(): Promise<Map<string, Strategy>> {
  if (!env.solana.devnetSponsorSecretKey) return Promise.resolve(new Map())
  walletMap ??= Promise.all(STRATEGIES.map(async (s) => [(await strategySigner(s.id)).address as string, s] as const)).then((e) => new Map(e))
  return walletMap
}

// ---------- State, rebuilt from the chain ----------

/** Cash left from the starting money after every trade. Exported for tests. */
export function cashAfter(trades: Pick<PracticeTrade, 'side' | 'quantity' | 'priceUsd'>[]): number {
  return trades.reduce((cash, t) => cash + (t.side === 'buy' ? -1 : 1) * t.quantity * t.priceUsd, START_USD)
}

async function state(s: Strategy) {
  const signer = await strategySigner(s.id)
  const trades = await history(signer.address)
  const open = positionsFrom(trades).filter((p) => p.quantity > 1e-12)
  const live = open.length ? (await prices(open.map((p) => p.mint))).prices : {}
  const lastPrice = (mint: string) => [...trades].reverse().find((t) => t.mint === mint)?.priceUsd ?? 0
  const holdings = open.map((p) => {
    const priceUsd = live[p.mint]?.usd ?? null
    // Without a price right now, value the holding at its last trade price rather than at zero.
    return { mint: p.mint, symbol: p.symbol, quantity: p.quantity, costUsd: p.costUsd, priceUsd, valueUsd: p.quantity * (priceUsd ?? lastPrice(p.mint)) }
  })
  const cashUsd = cashAfter(trades)
  return { signer, trades, holdings, cashUsd, valueUsd: cashUsd + holdings.reduce((a, h) => a + h.valueUsd, 0) }
}

const cachedState = (s: Strategy) => cached(`autopilot-state:${s.id}`, 60_000, () => state(s))

/** One unit of a strategy, for practice money put into it: its value now over its starting units. */
export async function strategyUnit(wallet: string): Promise<{ symbol: string; priceUsd: number } | null> {
  const s = (await strategyWallets()).get(wallet)
  if (!s) return null
  return { symbol: s.symbol, priceUsd: (await cachedState(s)).valueUsd / START_USD }
}

// ---------- Trading ----------

interface Order {
  side: 'buy' | 'sell'
  mint: string
  symbol: string
  quantity: number
  priceUsd: number
  reason: string
}

type Recorder = (s: Strategy, signer: KeyPairSigner, o: Order) => Promise<void>

/** Records one trade as a devnet memo signed by the strategy's wallet; the fee wallet pays the fee. Exported for a local test. */
export async function record(s: Strategy, signer: KeyPairSigner, o: Order) {
  const qty = Number(o.quantity.toPrecision(10))
  const px = Number(o.priceUsd.toPrecision(10))
  const reason = o.reason.replace(/\|/g, '/').slice(0, 240)
  const memo = `Autopilot ${s.name}: ${reason} | ${MEMO_TAG}|${o.side}|${o.mint}|${qty}|${px}|${memoSymbol(o.symbol)}|${signer.address}`
  const payer = await sponsor()
  const rpc = devnet()
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const tx = buildPracticeTransaction({ feePayer: payer.address, wallet: signer.address, memo, blockhash })
  const signed = await partiallySignTransaction([payer.keyPair, signer.keyPair], tx)
  assertIsFullySignedTransaction(signed)
  await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
  await waitForConfirmation(getSignatureFromTransaction(signed))
}

const usdShort = (n: number | null) =>
  n === null ? 'unknown' : n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `$${Math.round(n / 1_000)}K` : `$${Math.round(n)}`

async function runTrendPicker(s: Strategy, net: Network, rec: Recorder) {
  const where = net === 'base' ? 'Base' : 'Solana'
  const st = await state(s)
  const list = (await trending('24h', net)).tokens.filter((t) => t.priceUsd && !NOT_TRENDS.has(t.symbol.toUpperCase()))
  const rank = new Map(list.slice(0, TRENDING_KEEP).map((t, i) => [t.address, i + 1]))
  let cash = st.cashUsd
  const kept = new Set<string>()

  for (const h of st.holdings) {
    let reason: string | null = null
    if (!rank.has(h.mint)) {
      reason = `Left the top ${TRENDING_KEEP} of CoinGecko’s 24-hour trending list for ${where}.`
    } else {
      const check = await preTradeCheck(h.mint).catch(() => null)
      const risk = check?.findings.find((f) => f.level === 'risk')
      if (check?.verdict === 'high-risk') reason = `Alioth’s check now rates it high risk: ${risk?.title ?? check.headline}`
    }
    if (reason && h.priceUsd) {
      await rec(s, st.signer, { side: 'sell', mint: h.mint, symbol: h.symbol, quantity: h.quantity, priceUsd: h.priceUsd, reason })
      cash += h.quantity * h.priceUsd
    } else {
      kept.add(h.mint)
    }
  }

  let slots = SLOTS - kept.size
  for (const t of list.slice(0, CANDIDATES)) {
    if (slots <= 0) break
    if (kept.has(t.address)) continue
    const check = await preTradeCheck(t.address).catch(() => null)
    if (check?.verdict !== 'looks-standard') continue
    const usd = Math.min(st.valueUsd * SLOT_SHARE, cash)
    if (usd < MIN_TRADE_USD) break
    const priceUsd = (await prices([t.address])).prices[t.address]?.usd ?? t.priceUsd!
    const reason = `#${rank.get(t.address)} on CoinGecko’s 24-hour trending list for ${where}. Alioth’s check: looks standard, with ${usdShort(t.liquidityUsd)} of liquidity.`
    await rec(s, st.signer, { side: 'buy', mint: t.address, symbol: t.symbol, quantity: usd / priceUsd, priceUsd, reason })
    cash -= usd
    slots--
  }
}

/** Trades that bring a mix back to its target shares, sells first so their cash pays for the buys. Exported for tests. */
export function rebalance(input: {
  cashUsd: number
  parts: { mint: string; symbol: string; what: string; target: number; quantity: number; priceUsd: number }[]
  firstRun: boolean
}): Order[] {
  const value = input.cashUsd + input.parts.reduce((a, p) => a + p.quantity * p.priceUsd, 0)
  const share = (p: (typeof input.parts)[number]) => ((p.quantity * p.priceUsd) / value) * 100
  if (!input.firstRun && input.parts.every((p) => Math.abs(share(p) - p.target) <= DRIFT_POINTS)) return []
  const orders: Order[] = []
  let cash = input.cashUsd
  const why = (p: (typeof input.parts)[number]) =>
    input.firstRun
      ? `Setting up the mix: ${p.target}% in ${p.symbol}, ${p.what}.`
      : `Rebalancing: ${p.symbol} had drifted to ${share(p).toFixed(1)}% of the mix; its share is ${p.target}%.`
  for (const p of input.parts) {
    const excess = p.quantity * p.priceUsd - (value * p.target) / 100
    if (excess >= MIN_TRADE_USD) {
      orders.push({ side: 'sell', mint: p.mint, symbol: p.symbol, quantity: excess / p.priceUsd, priceUsd: p.priceUsd, reason: why(p) })
      cash += excess
    }
  }
  for (const p of input.parts) {
    const short = Math.min((value * p.target) / 100 - p.quantity * p.priceUsd, cash)
    if (short >= MIN_TRADE_USD) {
      orders.push({ side: 'buy', mint: p.mint, symbol: p.symbol, quantity: short / p.priceUsd, priceUsd: p.priceUsd, reason: why(p) })
      cash -= short
    }
  }
  return orders
}

async function runSteadyMix(s: Strategy, rec: Recorder) {
  const st = await state(s)
  const live = (await prices(MIX.map((m) => m.mint))).prices
  if (MIX.some((m) => !live[m.mint]?.usd)) throw new Error('Steady mix: a price is missing, so the mix waits for the next check')
  const parts = MIX.map((m) => ({
    ...m,
    quantity: st.holdings.find((h) => h.mint === m.mint)?.quantity ?? 0,
    priceUsd: live[m.mint]!.usd!,
  }))
  for (const o of rebalance({ cashUsd: st.cashUsd, parts, firstRun: st.trades.length === 0 })) await rec(s, st.signer, o)
}

const RUNNERS: Record<StrategyId, (s: Strategy, rec: Recorder) => Promise<void>> = {
  'trend-picker': (s, rec) => runTrendPicker(s, 'solana', rec),
  'base-trend-picker': (s, rec) => runTrendPicker(s, 'base', rec),
  'steady-mix': runSteadyMix,
}

// ---------- Schedule ----------

const CHECK_EVERY_MS = 30 * 60_000
const RUN_EVERY_MS = 24 * 3_600_000
const lastRun = new Map<StrategyId, number>()
let busy = false

async function tick() {
  if (busy) return
  busy = true
  try {
    for (const s of STRATEGIES) {
      try {
        if (!lastRun.has(s.id)) {
          // After a restart, the last trade on the chain says when the strategy last acted.
          const trades = await history((await strategySigner(s.id)).address)
          lastRun.set(s.id, (trades.at(-1)?.blockTime ?? 0) * 1000)
        }
        if (Date.now() - lastRun.get(s.id)! < RUN_EVERY_MS) continue
        await RUNNERS[s.id](s, record)
        lastRun.set(s.id, Date.now())
        console.info(`[autopilot] ${s.name} checked`)
      } catch (err) {
        console.warn(`[autopilot] ${s.name}: ${(err as Error).message}`)
      }
    }
  } finally {
    busy = false
  }
}

/** Runs the strategies once a day. Only one server should, so it's on for Railway by default (see env.autopilot). */
export function startAutopilot() {
  if (!env.autopilot || !env.solana.devnetSponsorSecretKey) return
  setTimeout(() => void tick(), 60_000).unref()
  setInterval(() => void tick(), CHECK_EVERY_MS).unref()
  console.info('[autopilot] on')
}

/** Runs one strategy now, whatever its schedule. For local testing; a dry run returns the orders instead of recording them. */
export async function runOnce(id: StrategyId, opts: { dryRun: boolean }) {
  const s = STRATEGIES.find((x) => x.id === id)
  if (!s) throw new BadRequest('Unknown strategy')
  const orders: Order[] = []
  await RUNNERS[id](s, opts.dryRun ? async (_s, _signer, o) => void orders.push(o) : record)
  return orders
}

// ---------- API ----------

async function view(s: Strategy) {
  const st = await cachedState(s)
  const logoByMint = await logos(st.holdings.map((h) => h.mint))
  const first = st.trades.find((t) => t.blockTime)?.blockTime ?? null
  const last = st.trades.at(-1)?.blockTime ?? null
  return {
    id: s.id,
    name: s.name,
    symbol: s.symbol,
    summary: s.summary,
    rules: s.rules,
    wallet: st.signer.address,
    startUsd: START_USD,
    startedAt: first ? new Date(first * 1000).toISOString() : null,
    lastTradeAt: last ? new Date(last * 1000).toISOString() : null,
    valueUsd: st.valueUsd,
    unitPriceUsd: st.valueUsd / START_USD,
    returnPct: (st.valueUsd / START_USD - 1) * 100,
    cashUsd: st.cashUsd,
    holdings: st.holdings
      .map((h) => ({ ...h, image: logoByMint.get(h.mint) ?? null, sharePct: (h.valueUsd / st.valueUsd) * 100 }))
      .sort((a, b) => b.valueUsd - a.valueUsd),
    tradeCount: st.trades.length,
  }
}

export function autopilotList() {
  return cached('autopilot-list', 60_000, async () => ({ strategies: await Promise.all(STRATEGIES.map(view)), attribution: ATTRIBUTION }))
}

export async function autopilotDetail(id: StrategyId) {
  const s = STRATEGIES.find((x) => x.id === id)!
  const [v, st] = await Promise.all([view(s), cachedState(s)])
  return {
    ...v,
    trades: st.trades
      .slice(-50)
      .reverse()
      .map((t) => ({
        signature: t.signature,
        side: t.side,
        mint: t.mint,
        symbol: t.symbol,
        quantity: t.quantity,
        priceUsd: t.priceUsd,
        usd: t.quantity * t.priceUsd,
        reason: t.reason ?? null,
        at: t.blockTime ? new Date(t.blockTime * 1000).toISOString() : null,
      })),
    attribution: ATTRIBUTION,
  }
}
