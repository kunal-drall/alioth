// Earn: ways to put a holding to work, with the yield measured from CoinGecko price history rather than quoted from the issuer.
import { cached } from './cache.js'
import { cg } from './coingecko.js'
import { ATTRIBUTION, tokensMeta } from './market.js'
import { WSOL_MINT } from './solana-rpc.js'

type Chart = { prices: [number, number][] }

const DAY_MS = 86_400_000

/** The middle value of a short run of numbers: one bad data point can't swing it. */
function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2
}

/**
 * How much a token's value grew against its base over the series, from daily USD closes of both.
 * Each end is the median of `window` days, because the two USD prices aren't sampled at exactly the same moment.
 */
export function growthVsBase(token: [number, number][], base: [number, number][], window = 7) {
  const baseByDay = new Map(base.map(([t, p]) => [Math.floor(t / DAY_MS), p]))
  const ratio = token
    .map(([t, p]) => {
      const b = baseByDay.get(Math.floor(t / DAY_MS))
      return { t, r: b ? p / b : NaN }
    })
    .filter((x) => Number.isFinite(x.r) && x.r > 0)
  if (ratio.length < window * 4) return null
  const start = median(ratio.slice(0, window).map((x) => x.r))
  const end = median(ratio.slice(-window).map((x) => x.r))
  const days = (ratio[ratio.length - 1]!.t - ratio[0]!.t) / DAY_MS
  return { growthPct: (end / start - 1) * 100, days: Math.round(days), latestRatio: ratio[ratio.length - 1]!.r }
}

const OPTIONS = [
  {
    id: 'jitosol',
    mint: 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
    coinId: 'jito-staked-sol',
    baseMint: WSOL_MINT,
    baseCoinId: 'solana',
    baseSymbol: 'SOL',
    title: 'SOL that earns',
    provider: 'Jito',
  },
] as const

export function earnOptions() {
  return cached('earn-options', 3_600_000, async () => {
    const meta = await tokensMeta(OPTIONS.flatMap((o) => [o.mint, o.baseMint]))
    const options = await Promise.all(
      OPTIONS.map(async (o) => {
        const [tok, base] = await Promise.all([
          cg<Chart>(`/coins/${o.coinId}/market_chart`, { vs_currency: 'usd', days: 365, interval: 'daily' }, 3_600_000),
          cg<Chart>(`/coins/${o.baseCoinId}/market_chart`, { vs_currency: 'usd', days: 365, interval: 'daily' }, 3_600_000),
        ])
        const g = growthVsBase(tok.prices, base.prices)
        const m = meta.get(o.mint)
        return {
          id: o.id,
          mint: o.mint,
          symbol: m?.symbol ?? 'JitoSOL',
          name: m?.name ?? 'Jito Staked SOL',
          image: m?.image ?? null,
          decimals: m?.decimals ?? 9,
          priceUsd: m?.priceUsd ?? null,
          liquidityUsd: m?.liquidityUsd ?? null,
          title: o.title,
          provider: o.provider,
          base: { mint: o.baseMint, symbol: o.baseSymbol, priceUsd: meta.get(o.baseMint)?.priceUsd ?? null },
          /** Measured: how much more SOL one JitoSOL was worth at the end of the period than at the start. */
          earned: g ? { pct: g.growthPct, days: g.days } : null,
          /** Today's value of one token in the base, e.g. 1 JitoSOL = 1.31 SOL. */
          valueInBase: g?.latestRatio ?? null,
        }
      }),
    )
    return { options, attribution: ATTRIBUTION }
  })
}
