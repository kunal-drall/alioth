// Weekly practice league. Every practice trade is a devnet memo whose network fee Alioth's fee wallet paid, so that
// wallet's transaction history is the full list of trades: the leaderboard is rebuilt from the chain, with no
// database. Ranking is the return on the money each wallet put in this week, at CoinGecko's live prices.
import { address, createSolanaRpc } from '@solana/kit'
import { getPrimarySkrDomain } from '@solana-mobile/skr-domain'
import { strategyWallets } from './autopilot.js'
import { cached } from './cache.js'
import { env } from './env.js'
import { ATTRIBUTION, priceAt, prices } from './market.js'
import { isSeeker, parseMemo, positionsFrom, sponsor, type PracticeTrade } from './practice.js'
import { rpcCall } from './solana-rpc.js'

interface SigInfo {
  signature: string
  memo: string | null
  err: unknown
  blockTime: number | null
}

/** Monday 00:00 UTC of the week containing `at`, and the next Monday. */
export function leagueWeek(at = new Date()): { start: Date; end: Date } {
  const d = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()))
  const sinceMonday = (d.getUTCDay() + 6) % 7
  const start = new Date(d.getTime() - sinceMonday * 86_400_000)
  return { start, end: new Date(start.getTime() + 7 * 86_400_000) }
}

// signature -> the user's wallet, or null when the trade is not genuine. Transactions never change, so keep forever.
const verified = new Map<string, string | null>()

/**
 * getSignaturesForAddress also lists transactions that merely mention the fee wallet, so anyone could post a memo
 * that looks like a practice trade with a made-up price. Count a trade only when Alioth's fee wallet paid for it:
 * then the server built it at CoinGecko's price and the user signed exactly that message (see cosign in practice.ts).
 */
async function verifiedWallet(signature: string, sponsorAddress: string): Promise<string | null | undefined> {
  if (verified.has(signature)) return verified.get(signature)
  const tx = await rpcCall<{ transaction: { message: { accountKeys: { pubkey: string; signer: boolean }[] } } } | null>(
    env.solana.devnetRpcUrl,
    'getTransaction',
    [signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }],
  ).catch(() => undefined)
  if (tx === undefined) return undefined // RPC failed: not cached, try again next time
  const keys = tx?.transaction.message.accountKeys ?? []
  const genuine = keys[0]?.pubkey === sponsorAddress && keys[0]?.signer
  const wallet = genuine ? (keys.find((k) => k.signer && k.pubkey !== sponsorAddress)?.pubkey ?? null) : null
  verified.set(signature, wallet)
  return wallet
}

async function weekTrades(start: Date, end: Date): Promise<Map<string, PracticeTrade[]>> {
  const payer = await sponsor()
  const since = Math.floor(start.getTime() / 1000)
  const until = Math.floor(end.getTime() / 1000)
  const sigs: SigInfo[] = []
  let before: string | undefined
  // Up to 5,000 recent fee-wallet transactions, newest first, stopping at the start of the week.
  for (let page = 0; page < 5; page++) {
    const batch = await rpcCall<SigInfo[]>(env.solana.devnetRpcUrl, 'getSignaturesForAddress', [
      payer.address,
      { limit: 1000, commitment: 'confirmed', ...(before ? { before } : {}) },
    ])
    sigs.push(...batch)
    const last = batch[batch.length - 1]
    if (batch.length < 1000 || !last || (last.blockTime ?? 0) < since) break
    before = last.signature
  }

  const byWallet = new Map<string, PracticeTrade[]>()
  // The league compares your own picks: practice money put into an autopilot strategy doesn't count.
  const funds = await strategyWallets()
  const todo = sigs.filter((s) => !s.err && (s.blockTime ?? 0) >= since && (s.blockTime ?? 0) < until)
  // Resolve wallets a few at a time to stay inside the public RPC's rate limit.
  for (let i = 0; i < todo.length; i += 8) {
    await Promise.all(
      todo.slice(i, i + 8).map(async (s) => {
        const parsed = parseMemo(s.memo)
        if (!parsed || funds.has(parsed.mint)) return
        const wallet = await verifiedWallet(s.signature, payer.address)
        if (!wallet || (parsed.wallet && parsed.wallet !== wallet)) return
        const { wallet: _w, ...trade } = parsed
        const list = byWallet.get(wallet) ?? []
        list.push({ ...trade, signature: s.signature, blockTime: s.blockTime })
        byWallet.set(wallet, list)
      }),
    )
  }
  for (const list of byWallet.values()) list.sort((a, b) => (a.blockTime ?? 0) - (b.blockTime ?? 0))
  return byWallet
}

export interface LeagueEntry {
  rank: number
  wallet: string
  returnPct: number
  pnlUsd: number
  investedUsd: number
  trades: number
  seeker: boolean
  /** The wallet's primary .skr name, if it has one, or the autopilot strategy's name. */
  name: string | null
  /** Set when the player is one of Alioth's autopilot strategies. */
  autopilot: string | null
}

/** Primary .skr name, cached for a day. */
const skrName = (wallet: string) =>
  cached(`skr:${wallet}`, 24 * 60 * 60_000, () => getPrimarySkrDomain(createSolanaRpc(env.solana.mainnetRpcUrl), address(wallet))).catch(
    () => null,
  )

/** Return on this week's practice money: realized plus open P&L over everything bought this week. Exported for tests. */
export function scoreWallet(trades: PracticeTrade[], livePrices: Record<string, { usd: number | null }>) {
  const investedUsd = trades.filter((t) => t.side === 'buy').reduce((a, t) => a + t.quantity * t.priceUsd, 0)
  if (investedUsd <= 0) return null
  let pnlUsd = 0
  for (const p of positionsFrom(trades)) {
    pnlUsd += p.realizedUsd
    const px = livePrices[p.mint]?.usd
    if (p.quantity > 1e-12 && px != null) pnlUsd += p.quantity * px - p.costUsd
  }
  return { investedUsd, pnlUsd, returnPct: (pnlUsd / investedUsd) * 100, trades: trades.length }
}

const MIN_TRADES = 2

type Ranked = { wallet: string; score: NonNullable<ReturnType<typeof scoreWallet>> }

/** Rank one week's wallets; `priceOf` values what each still holds (live prices now, closing prices for a past week). */
async function standings(week: { start: Date; end: Date }, priceOf: (mints: string[]) => Promise<Record<string, { usd: number | null }>>) {
  const byWallet = await weekTrades(week.start, week.end)
  const mints = [...new Set([...byWallet.values()].flat().map((t) => t.mint))]
  const px = mints.length ? await priceOf(mints) : {}
  const ranked = [...byWallet.entries()]
    .map(([w, trades]) => ({ wallet: w, score: scoreWallet(trades, px) }))
    .filter((x): x is Ranked => x.score !== null && x.score.trades >= MIN_TRADES)
    .sort((a, b) => b.score.returnPct - a.score.returnPct || b.score.investedUsd - a.score.investedUsd)
  return { ranked, players: byWallet.size }
}

async function livePrices(mints: string[]) {
  const out: Record<string, { usd: number | null }> = {}
  for (let i = 0; i < mints.length; i += 100) Object.assign(out, (await prices(mints.slice(i, i + 100))).prices)
  return out
}

/** Prices at the moment the week ended, from CoinGecko's minute candles: the final result can't drift afterwards. */
function closingPrices(end: Date) {
  return async (mints: string[]) => {
    const at = Math.floor(end.getTime() / 1000)
    const out: Record<string, { usd: number | null }> = {}
    for (let i = 0; i < mints.length; i += 5) {
      await Promise.all(mints.slice(i, i + 5).map(async (m) => void (out[m] = { usd: await priceAt(m, at) })))
    }
    return out
  }
}

async function toEntries(list: Ranked[], offset = 0): Promise<LeagueEntry[]> {
  const [seekers, names, funds] = await Promise.all([
    Promise.all(list.map((x) => isSeeker(x.wallet))),
    Promise.all(list.map((x) => skrName(x.wallet))),
    strategyWallets(),
  ])
  return list.map((x, i) => ({
    rank: offset + i + 1,
    wallet: x.wallet,
    returnPct: x.score.returnPct,
    pnlUsd: x.score.pnlUsd,
    investedUsd: x.score.investedUsd,
    trades: x.score.trades,
    seeker: seekers[i]!,
    name: funds.has(x.wallet) ? `Autopilot: ${funds.get(x.wallet)!.name}` : (names[i] ?? null),
    autopilot: funds.get(x.wallet)?.id ?? null,
  }))
}

export function league(wallet?: string) {
  return cached(`league:${wallet ?? ''}`, 60_000, async () => {
    const week = leagueWeek()
    const previous = { start: new Date(week.start.getTime() - 7 * 86_400_000), end: week.start }
    const [base, last] = await Promise.all([
      cached('league-base', 60_000, () => standings(week, livePrices)),
      // A finished week never changes, so its board is kept for six hours.
      cached(`league-final:${previous.start.toISOString()}`, 6 * 3_600_000, () => standings(previous, closingPrices(previous.end))),
    ])
    const mine = wallet ? base.ranked.findIndex((x) => x.wallet === wallet) : -1
    return {
      week: { start: week.start.toISOString(), end: week.end.toISOString() },
      players: base.players,
      minTrades: MIN_TRADES,
      entries: await toEntries(base.ranked.slice(0, 20)),
      you: mine >= 0 ? (await toEntries([base.ranked[mine]!], mine))[0]! : null,
      lastWeek: last.ranked.length
        ? {
            week: { start: previous.start.toISOString(), end: previous.end.toISOString() },
            players: last.players,
            entries: await toEntries(last.ranked.slice(0, 10)),
          }
        : null,
      attribution: ATTRIBUTION,
    }
  })
}
