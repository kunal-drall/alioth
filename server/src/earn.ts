// Earn: ways to put a holding to work. Staking yield is measured from CoinGecko price history rather than quoted
// from the issuer. A lending rate changes daily, so it is the protocol's current rate, labeled as such.
import { cached } from './cache.js'
import { cg } from './coingecko.js'
import { env } from './env.js'
import { ATTRIBUTION, tokensMeta } from './market.js'
import { rpcCall, USDC_MINT, WSOL_MINT } from './solana-rpc.js'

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

/** Jupiter Lend's `lending` program, which mints its jl tokens on deposit and burns them on withdrawal. */
export const JUPITER_LEND_LENDING_PROGRAM = 'jup3YeL8QhtSx1e253b2FDvsMNC87fDrgQZivbrndc9'

type Option = {
  id: string
  kind: 'staking' | 'lending'
  mint: string
  coinId: string
  base: { mint: string; coinId: string; symbol: string; decimals: number; native: boolean }
  title: string
  provider: string
}

const OPTIONS: Option[] = [
  {
    id: 'jitosol',
    kind: 'staking',
    mint: 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
    coinId: 'jito-staked-sol',
    base: { mint: WSOL_MINT, coinId: 'solana', symbol: 'SOL', decimals: 9, native: true },
    title: 'SOL that earns',
    provider: 'Jito',
  },
  {
    id: 'jlusdc',
    kind: 'lending',
    mint: '9BEcn9aPEmhSPbPQeFGjidRiEKki46fVQDyPpSQXPA2D',
    coinId: 'jupiter-lend-usdc',
    base: { mint: USDC_MINT, coinId: 'usd-coin', symbol: 'USDC', decimals: 6, native: false },
    title: 'USDC that earns',
    provider: 'Jupiter Lend',
  },
]

type LendToken = {
  address: string
  decimals: number
  totalAssets: string
  supplyRate: string
  rewardsRate: string
  totalRate: string
  liquiditySupplyData?: { withdrawable?: string }
}

/** Jupiter Lend's live numbers for its earn tokens: rates in basis points, amounts in the asset's base units. */
function jupiterLendTokens() {
  return cached('jupiter-lend-tokens', 600_000, async () => {
    const headers: Record<string, string> = { accept: 'application/json' }
    if (env.jupiter.apiKey) headers['x-api-key'] = env.jupiter.apiKey
    const res = await fetch(`${new URL(env.jupiter.baseUrl).origin}/lend/v1/earn/tokens`, {
      headers,
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) throw new Error(`Jupiter Lend ${res.status}`)
    const body = (await res.json()) as LendToken[] | { data?: LendToken[] }
    return Array.isArray(body) ? body : (body.data ?? [])
  })
}

/** Checked onchain: is the token's mint authority an account owned by `program`? */
function mintedByProgram(mint: string, program: string) {
  return cached(`minted-by:${mint}:${program}`, 86_400_000, async () => {
    type Info = { owner: string; data: { parsed?: { info?: { mintAuthority?: string | null } } } } | null
    const m = await rpcCall<{ value: Info }>(env.solana.mainnetRpcUrl, 'getAccountInfo', [mint, { encoding: 'jsonParsed' }])
    const authority = m.value?.data.parsed?.info?.mintAuthority
    if (!authority) return false
    const a = await rpcCall<{ value: { owner: string } | null }>(env.solana.mainnetRpcUrl, 'getAccountInfo', [authority, { encoding: 'base64', dataSlice: { offset: 0, length: 0 } }])
    return a.value?.owner === program
  })
}

/** The last day both series have a price for: today's value of one token in its base. */
function latestRatio(token: [number, number][], base: [number, number][]) {
  const baseByDay = new Map(base.map(([t, p]) => [Math.floor(t / DAY_MS), p]))
  for (let i = token.length - 1; i >= 0; i--) {
    const [t, p] = token[i]!
    const b = baseByDay.get(Math.floor(t / DAY_MS))
    if (b && p > 0) return p / b
  }
  return null
}

export function earnOptions() {
  return cached('earn-options', 3_600_000, async () => {
    const meta = await tokensMeta(OPTIONS.flatMap((o) => [o.mint, o.base.mint]))
    const lend = OPTIONS.some((o) => o.kind === 'lending') ? await jupiterLendTokens().catch(() => null) : null
    const options = await Promise.all(
      OPTIONS.map(async (o) => {
        const [tok, base] = await Promise.all([
          cg<Chart>(`/coins/${o.coinId}/market_chart`, { vs_currency: 'usd', days: 365, interval: 'daily' }, 3_600_000),
          cg<Chart>(`/coins/${o.base.coinId}/market_chart`, { vs_currency: 'usd', days: 365, interval: 'daily' }, 3_600_000),
        ])
        const g = growthVsBase(tok.prices, base.prices)
        const m = meta.get(o.mint)
        const l = o.kind === 'lending' ? lend?.find((t) => t.address === o.mint) : undefined
        const unit = 10 ** o.base.decimals
        return {
          id: o.id,
          kind: o.kind,
          mint: o.mint,
          symbol: m?.symbol ?? o.id,
          name: m?.name ?? o.title,
          image: m?.image ?? null,
          decimals: m?.decimals ?? 9,
          priceUsd: m?.priceUsd ?? null,
          liquidityUsd: m?.liquidityUsd ?? null,
          title: o.title,
          provider: o.provider,
          base: {
            mint: o.base.mint,
            symbol: o.base.symbol,
            decimals: o.base.decimals,
            native: o.base.native,
            priceUsd: meta.get(o.base.mint)?.priceUsd ?? null,
          },
          /** Measured: how much more of the base one token was worth at the end of the period than at the start. */
          earned: g ? { pct: g.growthPct, days: g.days } : null,
          /** A lending protocol's current yearly rate, which changes with demand to borrow. Not measured by Alioth. */
          rate: l
            ? {
                pct: Number(l.totalRate) / 100,
                lendingPct: Number(l.supplyRate) / 100,
                rewardsPct: Number(l.rewardsRate) / 100,
                source: o.provider,
                depositsUsd: (Number(l.totalAssets) / unit) * (meta.get(o.base.mint)?.priceUsd ?? 1),
                withdrawableUsd: l.liquiditySupplyData?.withdrawable
                  ? (Number(l.liquiditySupplyData.withdrawable) / unit) * (meta.get(o.base.mint)?.priceUsd ?? 1)
                  : null,
              }
            : null,
          /** Checked onchain: the provider's program mints this token on deposit, so "can mint more" is expected. */
          mintedByProvider:
            o.kind === 'lending' ? await mintedByProgram(o.mint, JUPITER_LEND_LENDING_PROGRAM).catch(() => false) : null,
          /** Today's value of one token in the base, e.g. 1 JitoSOL = 1.31 SOL. From CoinGecko prices. */
          valueInBase: g?.latestRatio ?? latestRatio(tok.prices, base.prices),
        }
      }),
    )
    return { options, attribution: ATTRIBUTION }
  })
}
