// Discover: top movers, themes and "why it's moving", built on CoinGecko's coin data and its onchain data.
//
// CoinGecko's coin-level endpoints (megafilter, categories, insights, news) know *why* a coin matters but speak
// in coin IDs. The app trades Solana mints. coinMints() bridges the two with /coins/list?include_platform=true,
// and every list is then checked against CoinGecko's onchain data so only tokens with real Solana liquidity show.
import { cached } from './cache.js'
import { cg } from './coingecko.js'
import { ATTRIBUTION, n, tokensMeta } from './market.js'

const DAY = 24 * 60 * 60_000

// ---------- Coin ID <-> Solana mint ----------

interface CoinListEntry {
  id: string
  symbol: string
  name: string
  platforms?: Record<string, string | null>
}

/** Coin ID -> Solana mint, and back. Rebuilt once a day from CoinGecko's full coin list. */
export function coinMints(): Promise<{ mintOf: Map<string, string>; coinOf: Map<string, string> }> {
  return cached('coin-mints', DAY, async () => {
    const list = await cg<CoinListEntry[]>('/coins/list', { include_platform: true }, DAY)
    const mintOf = new Map<string, string>()
    const coinOf = new Map<string, string>()
    for (const c of list) {
      const mint = c.platforms?.solana
      if (typeof mint === 'string' && mint.length >= 32) {
        mintOf.set(c.id, mint)
        coinOf.set(mint, c.id)
      }
    }
    return { mintOf, coinOf }
  })
}

// ---------- Insights ("why it's moving") ----------

export interface Insight {
  title: string
  description: string
  postedAt: string
}

interface InsightRow {
  title: string
  description: string
  related_coin_ids: string[]
  posted_at: string
}

const INSIGHT_MAX_AGE_MS = 3 * DAY

/** The newest CoinGecko insight per coin, from the latest 60 across the market. */
function recentInsights(): Promise<Map<string, Insight>> {
  return cached('recent-insights', 10 * 60_000, async () => {
    const pages = await Promise.all(
      [1, 2, 3].map((page) => cg<InsightRow[]>('/insights', { per_page: 20, page }, 10 * 60_000).catch(() => [] as InsightRow[])),
    )
    const byCoin = new Map<string, Insight>()
    for (const row of pages.flat()) {
      if (Date.now() - Date.parse(row.posted_at) > INSIGHT_MAX_AGE_MS) continue
      for (const id of row.related_coin_ids ?? []) {
        const prev = byCoin.get(id)
        if (!prev || prev.postedAt < row.posted_at) byCoin.set(id, { title: row.title, description: row.description, postedAt: row.posted_at })
      }
    }
    return byCoin
  })
}

/** Latest insight and news for one coin. Tokens CoinGecko hasn't listed as coins have neither. */
export async function coinStory(coinId: string | null) {
  if (!coinId) return { insight: null, news: [] }
  const [insights, news] = await Promise.all([
    cg<InsightRow[]>('/insights', { coin_id: coinId, per_page: 3 }, 10 * 60_000).catch(() => [] as InsightRow[]),
    cg<{ title: string; url: string; source_name: string; posted_at: string; type: string }[]>(
      '/news',
      { coin_id: coinId, per_page: 5, type: 'news', language: 'en' },
      15 * 60_000,
    ).catch(() => []),
  ])
  const latest = insights.find((i) => Date.now() - Date.parse(i.posted_at) <= 7 * DAY) ?? null
  return {
    insight: latest ? { title: latest.title, description: latest.description, postedAt: latest.posted_at } : null,
    news: news.slice(0, 4).map((a) => ({ title: a.title, url: a.url, source: a.source_name, postedAt: a.posted_at })),
  }
}

export interface Why {
  /** "insight": a dated CoinGecko insight. "facts": a line computed from CoinGecko market data. */
  kind: 'insight' | 'facts'
  text: string
  postedAt: string | null
}

const compactUsd = (v: number) =>
  v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `$${Math.round(v / 1e3)}K` : `$${Math.round(v)}`

/** A factual one-liner from market numbers, used when CoinGecko has no recent insight for the coin. */
export function factLine(s: {
  change24hPct: number | null
  change7dPct?: number | null
  volume24hUsd: number | null
  marketCapUsd?: number | null
  buys24h?: number | null
  sells24h?: number | null
}): string {
  const parts: string[] = []
  const vol = s.volume24hUsd
  const cap = s.marketCapUsd
  if (vol && cap && vol / cap >= 0.25) parts.push(`Traded ${compactUsd(vol)} today, ${Math.round((vol / cap) * 100)}% of its market value`)
  else if (vol) parts.push(`Traded ${compactUsd(vol)} today`)
  const b = s.buys24h ?? 0
  const sl = s.sells24h ?? 0
  if (b + sl >= 200) {
    const share = Math.round((b / (b + sl)) * 100)
    if (share >= 58) parts.push(`buys were ${share}% of trades`)
    else if (share <= 42) parts.push(`sells were ${100 - share}% of trades`)
  }
  if (s.change7dPct !== null && s.change7dPct !== undefined && s.change24hPct !== null) {
    const sameWay = Math.sign(s.change7dPct) === Math.sign(s.change24hPct)
    parts.push(`${sameWay ? '' : 'though '}${s.change7dPct >= 0 ? 'up' : 'down'} ${Math.abs(s.change7dPct).toFixed(0)}% over 7 days`)
  }
  if (parts.length === 0) return 'No news from CoinGecko in the last few days. The move shows only in trading data.'
  const line = parts.join(', ')
  return line.charAt(0).toUpperCase() + line.slice(1) + '.'
}

// ---------- Coins on Solana with real liquidity ----------

interface CoinMarket {
  id: string
  symbol: string
  name: string
  image: string | null
  current_price: number | null
  market_cap: number | null
  total_volume: number | null
  price_change_percentage_24h: number | null
  price_change_percentage_7d_in_currency?: number | null
}

export interface DiscoverToken {
  address: string
  coinId: string
  symbol: string
  name: string
  image: string | null
  priceUsd: number | null
  change24hPct: number | null
  change7dPct: number | null
  marketCapUsd: number | null
  volume24hUsd: number | null
  /** Liquidity of the token's Solana pools, from CoinGecko onchain data. */
  liquidityUsd: number | null
  why: Why
}

/** Minimum Solana liquidity for a coin to appear in movers and themes: below this, trades move the price too much. */
export const MIN_SOLANA_LIQUIDITY_USD = 100_000

async function onSolana(coins: CoinMarket[], limit: number, minLiquidity = MIN_SOLANA_LIQUIDITY_USD): Promise<DiscoverToken[]> {
  const [{ mintOf }, insights] = await Promise.all([coinMints(), recentInsights()])
  const candidates = coins.filter((c) => mintOf.has(c.id)).slice(0, 30)
  if (candidates.length === 0) return []
  const meta = await tokensMeta(candidates.map((c) => mintOf.get(c.id)!)).catch(() => new Map())
  const out: DiscoverToken[] = []
  for (const c of candidates) {
    const mint = mintOf.get(c.id)!
    const m = meta.get(mint)
    const liquidity = m?.liquidityUsd ?? null
    if (liquidity === null || liquidity < minLiquidity) continue
    const insight = insights.get(c.id)
    const change7d = n(c.price_change_percentage_7d_in_currency)
    out.push({
      address: mint,
      coinId: c.id,
      symbol: c.symbol.toUpperCase(),
      name: c.name,
      image: c.image ?? m?.image ?? null,
      priceUsd: n(c.current_price),
      change24hPct: n(c.price_change_percentage_24h),
      change7dPct: change7d,
      marketCapUsd: n(c.market_cap),
      volume24hUsd: n(c.total_volume),
      liquidityUsd: liquidity,
      why: insight
        ? { kind: 'insight', text: insight.title, postedAt: insight.postedAt }
        : {
            kind: 'facts',
            text: factLine({ change24hPct: n(c.price_change_percentage_24h), change7dPct: change7d, volume24hUsd: n(c.total_volume), marketCapUsd: n(c.market_cap) }),
            postedAt: null,
          },
    })
    if (out.length >= limit) break
  }
  return out
}

const SOLANA_COINS = { vs_currency: 'usd', asset_platform_id: 'solana', price_change_percentage: '24h,7d', per_page: 60 } as const

/** Biggest risers and fallers among Solana coins with $5M+ market value, $250K+ daily volume and real liquidity. */
export async function movers(window: '24h' | '7d' = '24h') {
  const filters = { ...SOLANA_COINS, market_cap_usd_min: 5_000_000, volume_usd_min: 250_000 }
  const ranked = (dir: 'desc' | 'asc') =>
    cg<CoinMarket[]>('/coins/megafilter', { ...filters, order: `price_change_percentage_${window}_${dir}` }, 3 * 60_000)
  const [up, down] = await Promise.all([ranked('desc'), ranked('asc')])
  const [gainers, losers] = await Promise.all([onSolana(up, 6), onSolana(down, 6)])
  return {
    window,
    gainers: gainers.filter((t) => (window === '24h' ? t.change24hPct : t.change7dPct)! > 0),
    losers: losers.filter((t) => (window === '24h' ? t.change24hPct : t.change7dPct)! < 0),
    attribution: ATTRIBUTION,
  }
}

// ---------- Themes (CoinGecko categories, Solana only) ----------

export const THEMES = [
  { id: 'solana-meme-coins', title: 'Memes', blurb: 'Coins that run on internet culture. The fastest-moving and riskiest corner of crypto.' },
  { id: 'ai-agents', title: 'AI agents', blurb: 'Tokens tied to AI agents and the platforms that launch them.' },
  { id: 'depin', title: 'Real-world networks', blurb: 'Projects that pay people to run physical networks: wireless, maps, GPUs, sensors.' },
  { id: 'decentralized-finance-defi', title: 'DeFi', blurb: 'Exchanges, lending and other finance apps that run onchain.' },
  { id: 'liquid-staking', title: 'Staking', blurb: 'Protocols that stake SOL for you and pay out rewards, and the tokens that govern them.' },
  { id: 'payment-solutions', title: 'Payments', blurb: 'Projects built to move money: payments, remittances, cards.' },
  { id: 'real-world-assets-rwa', title: 'Real-world assets', blurb: 'Tokens backed by things outside crypto, such as bonds, credit or commodities.' },
  { id: 'gaming', title: 'Gaming', blurb: 'Tokens used inside games and gaming platforms.' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']
export const THEME_IDS = THEMES.map((t) => t.id) as ThemeId[]

interface CategoryRow {
  id: string
  name: string
  market_cap: number | null
  market_cap_change_24h: number | null
  volume_24h: number | null
  top_3_coins?: string[]
}

export async function themes() {
  const cats = await cg<CategoryRow[]>('/coins/categories', {}, 10 * 60_000)
  const byId = new Map(cats.map((c) => [c.id, c]))
  return {
    themes: THEMES.map((t) => {
      const c = byId.get(t.id)
      return {
        id: t.id,
        title: t.title,
        blurb: t.blurb,
        // Category-wide figures across every chain, as CoinGecko reports them.
        marketCapUsd: n(c?.market_cap),
        change24hPct: n(c?.market_cap_change_24h),
        images: (c?.top_3_coins ?? []).slice(0, 3),
      }
    }),
    attribution: ATTRIBUTION,
  }
}

export async function theme(id: ThemeId) {
  const t = THEMES.find((x) => x.id === id)!
  const [coins, cats] = await Promise.all([
    cg<CoinMarket[]>('/coins/megafilter', { ...SOLANA_COINS, category: id, order: 'market_cap_desc' }, 5 * 60_000),
    cg<CategoryRow[]>('/coins/categories', {}, 10 * 60_000).catch(() => [] as CategoryRow[]),
  ])
  const c = cats.find((x) => x.id === id)
  return {
    id,
    title: t.title,
    blurb: t.blurb,
    change24hPct: n(c?.market_cap_change_24h),
    tokens: await onSolana(coins, 15, 50_000),
    attribution: ATTRIBUTION,
  }
}
