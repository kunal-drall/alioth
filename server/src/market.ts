// Market data for the app, assembled from CoinGecko and reshaped into small, app-friendly objects.
import {
  cg,
  type IncludedToken,
  type JsonApiItem,
  type PoolAttributes,
  type TokenAttributes,
  type TokenInfoAttributes,
  type TopHolder,
  type TradeAttributes,
} from './coingecko.js'
import { chainById, type ChainId } from './chains.js'
import { coinMints, coinStory, factLine } from './discover.js'
import { runPreTradeCheck, type CheckResult } from './precheck.js'
import { issuerPowers, referencePrice, SHAREHOLDER_RIGHTS_NOTE, usMarketStatus } from './stockcheck.js'

export const NET = 'solana'
/** Any chain Discover covers (see chains.ts). Token pages, the check and charts work on all of them. */
export type Network = ChainId
/** Networks Alioth trades on: Solana for real and in practice, Base in practice only. */
export type TradeNetwork = 'solana' | 'base'
export const NETWORKS = ['solana', 'base'] as const satisfies readonly TradeNetwork[]
/**
 * The network of a token Alioth can trade: Base for a 0x address, Solana otherwise. Holdings, prices and practice
 * trades only ever involve these two; tokens on other chains always travel with their network.
 */
export const networkOf = (address: string): TradeNetwork => (address.startsWith('0x') ? 'base' : 'solana')

/** Splits a list of token addresses by network, keeping their order. */
function byNetwork(addresses: string[]): [TradeNetwork, string[]][] {
  const groups = new Map<TradeNetwork, string[]>()
  for (const a of addresses) groups.set(networkOf(a), [...(groups.get(networkOf(a)) ?? []), a])
  return [...groups]
}

/**
 * Runs one lookup per network. A failure on one network only costs that network's tokens; if every lookup fails,
 * the first error is thrown.
 */
async function perNetwork<T>(addresses: string[], run: (net: TradeNetwork, list: string[]) => Promise<T>): Promise<T[]> {
  const settled = await Promise.allSettled(byNetwork(addresses).map(([net, list]) => run(net, list)))
  const ok = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  const failed = settled.find((r): r is PromiseRejectedResult => r.status === 'rejected')
  if (ok.length === 0 && failed) throw failed.reason
  return ok
}
export const ATTRIBUTION = { text: 'Data provided by CoinGecko API', url: 'https://www.coingecko.com/en/api' } as const

export const n = (v: string | number | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null
  const x = Number(v)
  return Number.isFinite(x) ? x : null
}

function relId(item: JsonApiItem<unknown>, key: string): string | null {
  const d = item.relationships?.[key]?.data
  if (!d) return null
  return Array.isArray(d) ? (d[0]?.id ?? null) : d.id
}

export interface TokenSummary {
  address: string
  symbol: string
  name: string
  image: string | null
  priceUsd: number | null
  change24hPct: number | null
  change1hPct: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  fdvUsd: number | null
  marketCapUsd: number | null
  poolAddress: string
  poolName: string
  poolCreatedAt: string | null
  buys24h: number | null
  sells24h: number | null
}

function poolToSummary(pool: JsonApiItem<PoolAttributes>, tokens: Map<string, IncludedToken['attributes']>): TokenSummary | null {
  const baseId = relId(pool, 'base_token')
  const base = baseId ? tokens.get(baseId) : undefined
  if (!base) return null
  const a = pool.attributes
  return {
    address: base.address,
    symbol: base.symbol,
    name: base.name,
    image: base.image_url && !base.image_url.includes('missing') ? base.image_url : null,
    priceUsd: n(a.base_token_price_usd),
    change24hPct: n(a.price_change_percentage?.h24),
    change1hPct: n(a.price_change_percentage?.h1),
    liquidityUsd: n(a.reserve_in_usd),
    volume24hUsd: n(a.volume_usd?.h24),
    fdvUsd: n(a.fdv_usd),
    marketCapUsd: n(a.market_cap_usd),
    poolAddress: a.address,
    poolName: a.name,
    poolCreatedAt: a.pool_created_at,
    buys24h: a.transactions?.h24?.buys ?? null,
    sells24h: a.transactions?.h24?.sells ?? null,
  }
}

function includedTokens(included: IncludedToken[] | undefined): Map<string, IncludedToken['attributes']> {
  const map = new Map<string, IncludedToken['attributes']>()
  for (const inc of included ?? []) if (inc.type === 'token') map.set(inc.id, inc.attributes)
  return map
}

function poolsToSummaries(pools: JsonApiItem<PoolAttributes>[], included: IncludedToken[] | undefined): TokenSummary[] {
  const tokens = includedTokens(included)
  const seen = new Set<string>()
  const out: TokenSummary[] = []
  for (const p of pools) {
    const s = poolToSummary(p, tokens)
    if (s && !seen.has(s.address)) {
      seen.add(s.address)
      out.push(s)
    }
  }
  return out
}

// ---------- Discover ----------

export async function trending(duration: '5m' | '1h' | '6h' | '24h', net: Network = 'solana') {
  const res = await cg<{ data: JsonApiItem<PoolAttributes>[]; included?: IncludedToken[] }>(
    `/onchain/networks/${net}/trending_pools`,
    { include: 'base_token,quote_token', duration },
    60_000,
  )
  const tokens = poolsToSummaries(res.data, res.included)
  // Order-book markets report a reserve of 0: there is no pool liquidity to show, not an empty pool.
  if (chainById(net).orderBook) for (const t of tokens) t.liquidityUsd = null
  return { network: net, tokens, attribution: ATTRIBUTION }
}

/**
 * Screener presets built on CoinGecko's pool megafilter (Analyst plan and above). The megafilter's `no_honeypot`
 * check is not supported for Solana and removes every Solana pool, so these presets don't use it.
 */
export const SCREENERS = {
  'safer-movers': {
    title: 'Safer movers',
    description: 'Up the most today, with real liquidity and a good GT Score.',
    params: { checks: 'good_gt_score', reserve_in_usd_min: 250_000, h24_volume_usd_min: 100_000, sort: 'h24_price_change_percentage_desc' },
  },
  'new-and-liquid': {
    title: 'New but liquid',
    description: 'Pools under 3 days old that already hold $100K+ and have a good GT Score.',
    params: { checks: 'good_gt_score', pool_created_hour_max: 72, reserve_in_usd_min: 100_000, sort: 'h24_volume_usd_desc' },
  },
  'spread-out': {
    title: 'Widely held',
    description: 'Top 10 wallets hold under 30%, with 5,000+ holders and deep liquidity.',
    params: { top_10_holders_percentage_max: 30, holder_count_min: 5_000, reserve_in_usd_min: 250_000, sort: 'h24_volume_usd_desc' },
  },
  'big-dips': {
    title: 'Big dips',
    description: 'Down 10%+ today with $500K+ liquidity and a good GT Score. Falling prices can keep falling.',
    // Without a minimum, CoinGecko assumes 0 and rejects a negative maximum.
    params: { checks: 'good_gt_score', price_change_percentage_min: -100, price_change_percentage_max: -10, reserve_in_usd_min: 500_000, sort: 'h24_price_change_percentage_asc' },
  },
} as const

export type ScreenerId = keyof typeof SCREENERS

export async function screener(id: ScreenerId) {
  const preset = SCREENERS[id]
  const res = await cg<{ data: JsonApiItem<PoolAttributes>[]; included?: IncludedToken[] }>(
    '/onchain/pools/megafilter',
    { networks: NET, include: 'base_token', ...preset.params },
    120_000,
  )
  return { id, title: preset.title, description: preset.description, tokens: poolsToSummaries(res.data, res.included), attribution: ATTRIBUTION }
}

export function screenerList() {
  return Object.entries(SCREENERS).map(([id, s]) => ({ id, title: s.title, description: s.description }))
}

// ---------- Token detail ----------

interface TokenDataResponse {
  data: JsonApiItem<TokenAttributes>
  included?: JsonApiItem<PoolAttributes>[]
}

function tokenData(address: string, net: Network) {
  return cg<TokenDataResponse>(`/onchain/networks/${net}/tokens/${address}`, { include: 'top_pools' }, 30_000)
}

/**
 * Candidate pools for the token page: CoinGecko's top 20 by volume and liquidity together, plus its top 20
 * by volume alone. The first list can lead with fake reserves, the second with meme pools; mainPools sorts it out.
 */
async function tokenPools(address: string, net: Network): Promise<JsonApiItem<PoolAttributes>[]> {
  const path = `/onchain/networks/${net}/tokens/${address}/pools`
  const lists = await Promise.all(
    (['h24_volume_usd_liquidity_desc', 'h24_volume_usd_desc'] as const).map((sort) =>
      cg<{ data: JsonApiItem<PoolAttributes>[] }>(path, { sort }, 60_000).then((r) => r.data, () => []),
    ),
  )
  return lists.flat()
}

export interface PoolRow {
  address: string
  name: string
  liquidityUsd: number | null
  volume24hUsd: number | null
  createdAt: string | null
  buys24h?: number | null
  sells24h?: number | null
}

/** A reserve over 100x a day's trading, above $1M, is the signature of a fake pool, not of a quiet one. */
const MAX_LIQUIDITY_TO_VOLUME = 100
const FAKE_RESERVE_FLOOR_USD = 1_000_000

/**
 * The pools worth showing: ones with real liquidity *and* real trading, ranked by the smaller of
 * the two. Drops pools whose reported reserve dwarfs their trading (fake reserves, e.g. "MONERO / SOL"
 * claiming $1.8B on $4M a day) and pools with no liquidity left (pump.fun curves). Exported for tests.
 */
export function mainPools(rows: PoolRow[], limit = 3): PoolRow[] {
  return rows
    .filter((r) => {
      const liq = r.liquidityUsd ?? 0
      const vol = r.volume24hUsd ?? 0
      if (liq <= 0) return false
      return !(liq > FAKE_RESERVE_FLOOR_USD && liq > MAX_LIQUIDITY_TO_VOLUME * vol)
    })
    .sort((a, b) => Math.min(b.liquidityUsd ?? 0, b.volume24hUsd ?? 0) - Math.min(a.liquidityUsd ?? 0, a.volume24hUsd ?? 0))
    .slice(0, limit)
}

const poolRow = (p: JsonApiItem<PoolAttributes>): PoolRow => ({
  address: p.attributes.address,
  name: p.attributes.name,
  liquidityUsd: n(p.attributes.reserve_in_usd),
  volume24hUsd: n(p.attributes.volume_usd?.h24),
  createdAt: p.attributes.pool_created_at,
  buys24h: p.attributes.transactions?.h24?.buys ?? null,
  sells24h: p.attributes.transactions?.h24?.sells ?? null,
})

function tokenInfo(address: string, net: Network) {
  return cg<{ data: JsonApiItem<TokenInfoAttributes> }>(`/onchain/networks/${net}/tokens/${address}/info`, {}, 10 * 60_000)
}

export async function token(address: string, net: Network = networkOf(address)) {
  const orderBook = chainById(net).orderBook
  const [data, info, busiest, change] = await Promise.all([
    tokenData(address, net),
    tokenInfo(address, net).catch(() => null),
    orderBook ? Promise.resolve([]) : tokenPools(address, net),
    pricesOn(net, [address]).then((p) => p[address]?.change24hPct ?? null, () => null),
  ])
  const t = data.data.attributes
  const i = info?.data.attributes
  const included = (data.included ?? []).filter((x) => x.type === 'pool')
  const pools = mainPools([...busiest, ...included].map(poolRow).filter((r, k, all) => all.findIndex((x) => x.address === r.address) === k))
  return {
    network: net,
    /** Spot trading on an order book: there is no pool liquidity, and liquidityUsd is null. */
    orderBook,
    token: {
      address: t.address,
      symbol: t.symbol,
      name: t.name,
      decimals: t.decimals,
      image: t.image_url && !t.image_url.includes('missing') ? t.image_url : null,
      priceUsd: n(t.price_usd),
      // The token's own 24h change across its pools, not whichever pool happens to be listed first.
      change24hPct: change,
      liquidityUsd: orderBook ? null : n(t.total_reserve_in_usd),
      volume24hUsd: n(t.volume_usd?.h24),
      fdvUsd: n(t.fdv_usd),
      marketCapUsd: n(t.market_cap_usd),
      coingeckoId: t.coingecko_coin_id,
    },
    about: i
      ? {
          // CoinGecko marks community-submitted metadata as unvetted unless the token is GT Verified.
          verified: Boolean(i.gt_verified),
          description: i.gt_verified ? i.description : null,
          websites: i.gt_verified ? (i.websites ?? []) : [],
          twitter: i.gt_verified ? i.twitter_handle : null,
          categories: i.categories ?? [],
          holderCount: i.holders?.count ?? null,
          gtScore: i.gt_score,
        }
      : null,
    pools,
    attribution: ATTRIBUTION,
  }
}

/** "Why it's moving" for a token page: CoinGecko's latest insight and news for the coin, or a line of facts. */
export async function tokenStory(address: string, net: Network = networkOf(address)) {
  const [detail, mints] = await Promise.all([token(address, net), coinMints().catch(() => null)])
  const t = detail.token
  // Wrapped SOL is how SOL trades in pools; its news and insights live under the `solana` coin.
  const coinId = address === WSOL_MINT ? 'solana' : (t.coingeckoId ?? mints?.coinOf.get(address) ?? null)
  const story = await coinStory(coinId)
  const top = detail.pools[0]
  return {
    coinId,
    why: story.insight
      ? { kind: 'insight' as const, text: story.insight.title, detail: story.insight.description, postedAt: story.insight.postedAt }
      : {
          kind: 'facts' as const,
          text: factLine({ change24hPct: t.change24hPct, volume24hUsd: t.volume24hUsd, marketCapUsd: address === WSOL_MINT ? null : (t.marketCapUsd ?? t.fdvUsd), buys24h: top?.buys24h, sells24h: top?.sells24h }),
          detail: null,
          postedAt: null,
        },
    news: story.news,
    attribution: ATTRIBUTION,
  }
}

function describeWindow(firstIso: string, lastIso: string, count: number): string {
  const ms = Math.abs(new Date(lastIso).getTime() - new Date(firstIso).getTime())
  const minutes = Math.max(1, Math.round(ms / 60_000))
  const span = minutes < 90 ? `${minutes} min` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes / 1440)} days`
  return `the last ${count} trades (${span})`
}

export async function preTradeCheck(
  address: string,
  net: Network = networkOf(address),
): Promise<CheckResult & { network: Network; symbol: string; attribution: typeof ATTRIBUTION }> {
  const chain = chainById(net)
  const [data, info, holders, trades] = await Promise.all([
    tokenData(address, net),
    tokenInfo(address, net).catch(() => null),
    cg<{ data: { attributes: { holders: TopHolder[] } } }>(`/onchain/networks/${net}/tokens/${address}/top_holders`, { holders: 10 }, 10 * 60_000).catch(
      () => null,
    ),
    cg<{ data: JsonApiItem<TradeAttributes>[] }>(`/onchain/networks/${net}/tokens/${address}/trades`, { trading_period: '1d', per_page: 300 }, 60_000).catch(
      () => null,
    ),
  ])

  const t = data.data.attributes
  const i = info?.data.attributes
  const pools = (data.included ?? []).filter((x) => x.type === 'pool')
  const created = pools.map((p) => p.attributes.pool_created_at).filter((x): x is string => Boolean(x))
  const oldest = created.length ? created.reduce((a, b) => (a < b ? a : b)) : null

  let recentFlow: { buysUsd: number; sellsUsd: number; window: string } | null = null
  const list = (trades?.data ?? []).filter((tr) => !tr.attributes.is_anomalous)
  if (list.length > 0) {
    let buysUsd = 0
    let sellsUsd = 0
    for (const tr of list) {
      const v = n(tr.attributes.volume_in_usd) ?? 0
      if (tr.attributes.kind === 'buy') buysUsd += v
      else sellsUsd += v
    }
    const times = list.map((tr) => tr.attributes.block_timestamp).sort()
    recentFlow = { buysUsd, sellsUsd, window: describeWindow(times[0]!, times[times.length - 1]!, list.length) }
  }

  // Some networks (Hyperliquid) answer the holders request with no attributes at all.
  const top = holders?.data?.attributes?.holders?.[0]
  const result = runPreTradeCheck({
    symbol: t.symbol,
    liquidityUsd: chain.orderBook ? null : n(t.total_reserve_in_usd),
    orderBook: chain.orderBook,
    volume24hUsd: n(t.volume_usd?.h24),
    oldestPoolCreatedAt: oldest,
    mintAuthority: i?.mint_authority ?? null,
    freezeAuthority: i?.freeze_authority ?? null,
    isHoneypot: i?.is_honeypot ?? null,
    top10HolderPct: n(i?.holders?.distribution_percentage?.top_10),
    holderCount: i?.holders?.count ?? null,
    largestHolder: top ? { pct: n(top.percentage) ?? 0, label: top.label } : null,
    developerHoldingPct: n(i?.developer_holding_percentage),
    gtScore: i?.gt_score ?? null,
    gtVerified: Boolean(i?.gt_verified),
    listedOnCoinGecko: Boolean(t.coingecko_coin_id),
    categories: i?.categories ?? [],
    launchpad: (i?.launchpad_details ?? t.launchpad_details)
      ? { completed: (i?.launchpad_details ?? t.launchpad_details)?.completed ?? null, graduationPct: (i?.launchpad_details ?? t.launchpad_details)?.graduation_percentage ?? null }
      : null,
    recentFlow,
    network: net,
    chainName: chain.name,
  })
  return { ...result, network: net, symbol: t.symbol, attribution: ATTRIBUTION }
}

// ---------- Charts ----------

const CHART_RANGES = {
  '1d': { timeframe: 'minute', aggregate: 15, limit: 96 },
  '7d': { timeframe: 'hour', aggregate: 1, limit: 168 },
  '30d': { timeframe: 'hour', aggregate: 4, limit: 180 },
  '1y': { timeframe: 'day', aggregate: 1, limit: 365 },
} as const
export type ChartRange = keyof typeof CHART_RANGES
export const CHART_RANGE_IDS = Object.keys(CHART_RANGES) as ChartRange[]

export async function chart(address: string, range: ChartRange, net: Network = networkOf(address)) {
  const r = CHART_RANGES[range]
  const res = await cg<{ data: { attributes: { ohlcv_list: [number, number, number, number, number, number][] } } }>(
    `/onchain/networks/${net}/tokens/${address}/ohlcv/${r.timeframe}`,
    { aggregate: r.aggregate, limit: r.limit, currency: 'usd' },
    range === '1d' ? 60_000 : 5 * 60_000,
  )
  // Oldest first, as [unixSeconds, close].
  const points = res.data.attributes.ohlcv_list.map((c) => [c[0], c[4]] as [number, number]).sort((a, b) => a[0] - b[0])
  return { range, points, attribution: ATTRIBUTION }
}

/** Close price of the candle that contains `unixSeconds`, from the token's most liquid pool. */
export async function priceAt(address: string, unixSeconds: number): Promise<number | null> {
  const res = await cg<{ data: { attributes: { ohlcv_list: [number, number, number, number, number, number][] } } }>(
    `/onchain/networks/${networkOf(address)}/tokens/${address}/ohlcv/minute`,
    { aggregate: 1, limit: 1, before_timestamp: unixSeconds, currency: 'usd' },
    24 * 3_600_000,
  ).catch(() => null)
  const candle = res?.data.attributes.ohlcv_list[0]
  return candle ? candle[4] : null
}

// ---------- Prices ----------

/** USD price and 24h change for tokens on one network. */
async function pricesOn(net: Network, list: string[]) {
  const res = await cg<{
    data: { attributes: { token_prices: Record<string, string | null>; h24_price_change_percentage?: Record<string, string | null> } }
  }>(`/onchain/simple/networks/${net}/token_price/${list.join(',')}`, { include_24hr_price_change: true }, 20_000)
  const out: Record<string, { usd: number | null; change24hPct: number | null }> = {}
  for (const a of list) {
    out[a] = { usd: n(res.data.attributes.token_prices[a]), change24hPct: n(res.data.attributes.h24_price_change_percentage?.[a]) }
  }
  return out
}

export async function prices(addresses: string[]) {
  const out: Record<string, { usd: number | null; change24hPct: number | null }> = {}
  for (const a of addresses) out[a] = { usd: null, change24hPct: null }
  await perNetwork(addresses, async (net, list) => Object.assign(out, await pricesOn(net, list)))
  return { prices: out, attribution: ATTRIBUTION }
}

/** Decimals and USD price for up to 30 tokens on Solana or Base. */
export async function tokensMeta(addresses: string[]) {
  const lists = await perNetwork(addresses, (net, list) =>
    cg<{ data: JsonApiItem<TokenAttributes>[] }>(`/onchain/networks/${net}/tokens/multi/${list.join(',')}`, {}, 30_000).then((r) => r.data),
  )
  const out = new Map<
    string,
    { symbol: string; name: string; decimals: number | null; priceUsd: number | null; liquidityUsd: number | null; image: string | null }
  >()
  for (const d of lists.flat()) {
    const a = d.attributes
    out.set(a.address, {
      symbol: a.symbol,
      name: a.name,
      decimals: a.decimals,
      priceUsd: n(a.price_usd),
      liquidityUsd: n(a.total_reserve_in_usd),
      image: a.image_url,
    })
  }
  return out
}

const WSOL_MINT = 'So11111111111111111111111111111111111111112'

/** Logo URLs for up to 30 tokens, cached for a day. A failed lookup only costs the logos. */
export async function logos(addresses: string[]): Promise<Map<string, string>> {
  const list = [...new Set(addresses)].slice(0, 30)
  const out = new Map<string, string>()
  if (list.length === 0) return out
  const found = await perNetwork(list, (net, part) =>
    cg<{ data: JsonApiItem<TokenAttributes>[] }>(`/onchain/networks/${net}/tokens/multi/${part.join(',')}`, {}, 24 * 60 * 60_000).then((r) => r.data),
  ).catch(() => [])
  for (const d of found.flat()) {
    const url = d.attributes.image_url
    if (url && !url.includes('missing')) out.set(d.attributes.address, url)
  }
  return out
}

// ---------- Wallet portfolio and PnL ----------

interface Balance {
  network: string
  address: string
  token_type: string
  name: string
  symbol: string
  decimals: number
  balance: string | null
  balance_raw: string
  price_usd: string | null
  value_usd: string | null
  h24_price_change_percentage: string | null
  total_reserve_in_usd: string | null
}

interface PnlToken {
  network: string
  address: string
  symbol: string
  realized_pnl_usd: string | null
  unrealized_pnl_usd: string | null
  average_buy_price_usd: string | null
  total_buy_usd: string | null
  total_sell_usd: string | null
}

/**
 * The EVM chains Alioth covers that CoinGecko reports wallet holdings on (not Hyperliquid's spot market). One
 * request may not mix Solana with EVM networks, so a wallet is read on one family or the other.
 */
const EVM_WALLET_NETWORKS: ChainId[] = ['eth', 'base', 'arbitrum', 'bsc', 'robinhood']

/** Logos for tokens on any covered chain, keyed "<network>:<address>". */
async function logosOn(items: { network: string; address: string }[]): Promise<Map<string, string>> {
  const byNet = new Map<string, Set<string>>()
  for (const i of items) byNet.set(i.network, (byNet.get(i.network) ?? new Set()).add(i.address))
  const out = new Map<string, string>()
  await Promise.all(
    [...byNet].map(async ([net, set]) => {
      const list = [...set].slice(0, 30)
      const res = await cg<{ data: JsonApiItem<TokenAttributes>[] }>(`/onchain/networks/${net}/tokens/multi/${list.join(',')}`, {}, 24 * 60 * 60_000).catch(() => null)
      for (const d of res?.data ?? []) {
        const url = d.attributes.image_url
        const a = d.attributes.address
        // EVM addresses compare in lowercase; Solana addresses are case-sensitive.
        if (url && !url.includes('missing')) out.set(`${net}:${a.startsWith('0x') ? a.toLowerCase() : a}`, url)
      }
    }),
  )
  return out
}

/** Holdings, value and profit for any Solana or EVM wallet. Holdings are public onchain; nothing here is private. */
export async function walletPortfolio(address: string) {
  const evm = address.startsWith('0x')
  const networks = evm ? EVM_WALLET_NETWORKS.join(',') : NET
  // EVM wallets collect airdropped junk with made-up prices: count only tokens that have real money in pools.
  const filters = evm ? { reserve_in_usd_min: 10_000 } : {}
  const [balances, pnl] = await Promise.all([
    cg<{ data: { attributes: { total_value_usd: string | null; networks?: { network: string; value_usd: string | null; holdings: number }[]; balances: Balance[] } } }>(
      `/onchain/wallets/${address}/balances`,
      { networks, per_page: 100, ...filters },
      60_000,
    ),
    cg<{ data: { attributes: { total_realized_pnl_usd: string | null; total_unrealized_pnl_usd: string | null; token_stats: PnlToken[] } } }>(
      `/onchain/wallets/${address}/pnl`,
      { networks, per_page: 100, sort: 'unrealized_pnl_usd_desc' },
      5 * 60_000,
    ).catch(() => null),
  ])

  const key = (network: string, a: string) => `${network}:${evm ? a.toLowerCase() : a}`
  const pnlByToken = new Map<string, PnlToken>()
  for (const s of pnl?.data.attributes.token_stats ?? []) pnlByToken.set(key(s.network ?? NET, s.address), s)

  // The token page for a holding. A chain's own coin (SOL, ETH, BNB) opens its wrapped version, the one with pools.
  const tokenOf = (b: Balance): string | null =>
    b.token_type !== 'native' ? b.address : b.network === NET ? WSOL_MINT : (chainById(b.network as ChainId)?.native?.address ?? null)

  // Logos for the 30 most valuable holdings.
  const byValue = [...balances.data.attributes.balances].sort((a, b) => (n(b.value_usd) ?? 0) - (n(a.value_usd) ?? 0))
  const logoByToken = await logosOn(byValue.slice(0, 30).flatMap((b) => (tokenOf(b) ? [{ network: b.network, address: tokenOf(b)! }] : [])))

  const holdings = balances.data.attributes.balances.map((b) => {
    const amount = b.balance !== null ? Number(b.balance) : Number(b.balance_raw) / 10 ** b.decimals
    const p = pnlByToken.get(key(b.network, b.address))
    const token = tokenOf(b)
    return {
      address: b.address,
      network: b.network,
      tokenAddress: token,
      symbol: b.symbol,
      name: b.name,
      image: token ? (logoByToken.get(key(b.network, token)) ?? null) : null,
      native: b.token_type === 'native',
      amount,
      priceUsd: n(b.price_usd),
      valueUsd: n(b.value_usd),
      change24hPct: n(b.h24_price_change_percentage),
      liquidityUsd: n(b.total_reserve_in_usd),
      avgBuyPriceUsd: n(p?.average_buy_price_usd),
      unrealizedPnlUsd: n(p?.unrealized_pnl_usd),
      realizedPnlUsd: n(p?.realized_pnl_usd),
    }
  })

  // What moved the portfolio today: dollar change per holding over 24h.
  const movers = holdings
    .filter((h) => h.valueUsd !== null && h.change24hPct !== null)
    .map((h) => {
      const v = h.valueUsd as number
      const pct = h.change24hPct as number
      return { symbol: h.symbol, address: h.address, changeUsd: v - v / (1 + pct / 100), changePct: pct }
    })
    .sort((a, b) => Math.abs(b.changeUsd) - Math.abs(a.changeUsd))
    .slice(0, 3)

  // Value per chain, largest first, for chains where the wallet holds something.
  const byNetwork = (balances.data.attributes.networks ?? [])
    .filter((x) => x.holdings > 0)
    .map((x) => ({ network: x.network, valueUsd: n(x.value_usd), holdings: x.holdings }))
    .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0))

  return {
    address,
    family: evm ? ('evm' as const) : ('solana' as const),
    totalValueUsd: n(balances.data.attributes.total_value_usd),
    networks: byNetwork,
    realizedPnlUsd: n(pnl?.data.attributes.total_realized_pnl_usd),
    unrealizedPnlUsd: n(pnl?.data.attributes.total_unrealized_pnl_usd),
    holdings,
    movers,
    attribution: ATTRIBUTION,
  }
}

// ---------- Tokenized stocks (RWA) ----------

interface RwaMarket {
  id: string
  symbol: string
  name: string
  asset_type: string
  image: string | { large?: string; small?: string; thumb?: string } | null
  tokenized_market_data: {
    current_price: number | null
    market_cap: number | null
    total_volume: number | null
    price_change_percentage_24h: number | null
  } | null
}

const imageOf = (img: RwaMarket['image']): string | null => (typeof img === 'string' ? img : (img?.large ?? img?.small ?? null))

export async function stocks() {
  const res = await cg<RwaMarket[]>('/rwas/markets', { asset_type: 'stock', order: 'market_cap_desc', per_page: 60 }, 5 * 60_000)
  return {
    stocks: res.map((r) => ({
      id: r.id,
      symbol: r.symbol.toUpperCase(),
      name: r.name,
      image: imageOf(r.image),
      priceUsd: r.tokenized_market_data?.current_price ?? null,
      change24hPct: r.tokenized_market_data?.price_change_percentage_24h ?? null,
      tokenizedMarketCapUsd: r.tokenized_market_data?.market_cap ?? null,
      volume24hUsd: r.tokenized_market_data?.total_volume ?? null,
    })),
    attribution: ATTRIBUTION,
  }
}

interface RwaDetail extends RwaMarket {
  tokens?: { id: string; symbol: string; name: string; platforms: Record<string, string>; issuer_details?: { id: string; name: string } | null }[]
}

export async function stock(id: string) {
  const r = await cg<RwaDetail>(`/rwas/${id}`, { tokens: true, tokenized_market_data: true }, 5 * 60_000)
  const tokenizedAvg = r.tokenized_market_data?.current_price ?? null
  const onSolana = (r.tokens ?? []).filter((t) => typeof t.platforms?.solana === 'string' && t.platforms.solana.length > 0).slice(0, 30)
  const mints = onSolana.map((t) => t.platforms.solana!)
  const [meta, reference, powers] = await Promise.all([
    mints.length ? tokensMeta(mints).catch(() => new Map() as Awaited<ReturnType<typeof tokensMeta>>) : new Map() as Awaited<ReturnType<typeof tokensMeta>>,
    referencePrice(id),
    issuerPowers(mints),
  ])
  // Premiums are measured against the share price perp markets track; without one, against the tokenized average.
  const base = reference?.priceUsd ?? tokenizedAvg

  return {
    id: r.id,
    symbol: r.symbol.toUpperCase(),
    name: r.name,
    image: imageOf(r.image),
    // Average price across all tokenized versions of this stock (not the stock exchange price).
    tokenizedAvgPriceUsd: tokenizedAvg,
    change24hPct: r.tokenized_market_data?.price_change_percentage_24h ?? null,
    reference: reference
      ? { priceUsd: reference.priceUsd, venues: reference.venues, source: 'Index price of stock perpetual markets on CoinGecko' }
      : null,
    market: usMarketStatus(),
    rightsNote: SHAREHOLDER_RIGHTS_NOTE,
    tokens: onSolana.map((t) => {
      const mint = t.platforms.solana!
      const m = meta.get(mint)
      const price = m?.priceUsd ?? null
      return {
        mint,
        symbol: t.symbol.toUpperCase(),
        name: t.name,
        issuer: t.issuer_details?.name ?? null,
        priceUsd: price,
        liquidityUsd: m?.liquidityUsd ?? null,
        spreadVsAvgPct: price !== null && tokenizedAvg ? (price / tokenizedAvg - 1) * 100 : null,
        /** Price against the real share (or the tokenized average when no reference exists). */
        premiumPct: price !== null && base ? (price / base - 1) * 100 : null,
        powers: powers.get(mint) ?? null,
      }
    }),
    otherChains: (r.tokens ?? []).length - onSolana.length,
    attribution: ATTRIBUTION,
  }
}
