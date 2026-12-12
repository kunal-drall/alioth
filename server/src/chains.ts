// The chains Discover covers. Solana trades for real, Base in practice, and the others can be checked and followed.
// Each one is a CoinGecko onchain network (trending pools, token pages, the check) plus a CoinGecko ecosystem
// category (every coin on the chain, largest first).
import { cached } from './cache.js'
import { cg, type JsonApiItem, type TokenAttributes } from './coingecko.js'
import { ATTRIBUTION, n } from './market.js'
import { VERY_THIN_USD } from './precheck.js'

export type ChainId = 'solana' | 'base' | 'arbitrum' | 'robinhood' | 'hyperliquid' | 'eth' | 'bsc'
/** trade: real trades and practice. practice: practice trades only. view: check and follow prices, no trading. */
export type ChainMode = 'trade' | 'practice' | 'view'

export interface Chain {
  /** CoinGecko onchain network id. */
  id: ChainId
  name: string
  blurb: string
  mode: ChainMode
  /** CoinGecko asset platform id: where coins list their contract address on this chain. */
  platform: string
  /** CoinGecko category with every coin on the chain. */
  category: string
  /** How token addresses look: Solana mints, EVM contracts, or Hyperliquid spot token ids. */
  addressKind: 'solana' | 'evm' | 'hypercore'
  /** Spot tokens trade on an order book, not in pools, so there is no pool liquidity to measure. */
  orderBook: boolean
  /** The chain's own coin, which pools hold as a wrapped token. */
  native?: { coinId: string; address: string }
}

export const CHAINS: readonly Chain[] = [
  {
    id: 'solana',
    name: 'Solana',
    blurb: 'Where Alioth trades. Fast and cheap, with the busiest token market.',
    mode: 'trade',
    platform: 'solana',
    category: 'solana-ecosystem',
    addressKind: 'solana',
    orderBook: false,
    native: { coinId: 'solana', address: 'So11111111111111111111111111111111111111112' },
  },
  {
    id: 'base',
    name: 'Base',
    blurb: 'Coinbase’s network, built on Ethereum. Practice trades here; real ones are coming.',
    mode: 'practice',
    platform: 'base',
    category: 'base-ecosystem',
    addressKind: 'evm',
    orderBook: false,
    native: { coinId: 'ethereum', address: '0x4200000000000000000000000000000000000006' },
  },
  {
    id: 'arbitrum',
    name: 'Arbitrum',
    blurb: 'A faster, cheaper network built on Ethereum.',
    mode: 'view',
    platform: 'arbitrum-one',
    category: 'arbitrum-ecosystem',
    addressKind: 'evm',
    orderBook: false,
    native: { coinId: 'ethereum', address: '0x82af49447d8a07e3bd95bd0d56f35241523fbab1' },
  },
  {
    id: 'robinhood',
    name: 'Robinhood Chain',
    blurb: 'Robinhood’s network, built on Arbitrum, with tokenized stocks.',
    mode: 'view',
    platform: 'robinhood',
    category: 'robinhood-ecosystem',
    addressKind: 'evm',
    orderBook: false,
  },
  {
    id: 'hyperliquid',
    name: 'Hyperliquid',
    blurb: 'Hyperliquid’s spot market, where tokens trade on an order book instead of in pools.',
    mode: 'view',
    platform: 'hyperliquid',
    category: 'hyperliquid-ecosystem',
    addressKind: 'hypercore',
    orderBook: true,
  },
  {
    id: 'eth',
    name: 'Ethereum',
    blurb: 'The first big smart-contract network. Fees are higher than on the networks built on it.',
    mode: 'view',
    platform: 'ethereum',
    category: 'ethereum-ecosystem',
    addressKind: 'evm',
    orderBook: false,
    native: { coinId: 'ethereum', address: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2' },
  },
  {
    id: 'bsc',
    name: 'BNB Chain',
    blurb: 'The network started by Binance.',
    mode: 'view',
    platform: 'binance-smart-chain',
    category: 'binance-smart-chain',
    addressKind: 'evm',
    orderBook: false,
    native: { coinId: 'binancecoin', address: '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c' },
  },
]

export const CHAIN_IDS = CHAINS.map((c) => c.id)
export const chainById = (id: ChainId): Chain => CHAINS.find((c) => c.id === id)!

const HOUR = 60 * 60_000
const DAY = 24 * HOUR

/** Chain logos from CoinGecko's asset platforms. A failed lookup only costs the logos. */
function chainImages(): Promise<Map<string, string>> {
  return cached('chain-images', DAY, async () => {
    const plats = await cg<{ id: string; image?: { small?: string | null } | null }[]>('/asset_platforms', {}, DAY)
    const out = new Map<string, string>()
    for (const p of plats) if (p.image?.small) out.set(p.id, p.image.small)
    return out
  })
}

export const publicChain = (c: Chain, images?: Map<string, string>) => ({
  id: c.id,
  name: c.name,
  blurb: c.blurb,
  mode: c.mode,
  orderBook: c.orderBook,
  image: images?.get(c.platform) ?? null,
})

export async function chainList() {
  const images = await chainImages().catch(() => undefined)
  return { chains: CHAINS.map((c) => publicChain(c, images)), attribution: ATTRIBUTION }
}

/** Coin ID -> contract address on one chain, from CoinGecko's full coin list (fetched once a day). */
function platformAddresses(chain: Chain): Promise<Map<string, string>> {
  return cached(`platform-addresses:${chain.platform}`, DAY, async () => {
    const list = await cg<{ id: string; platforms?: Record<string, string | null> }[]>('/coins/list', { include_platform: true }, DAY)
    const out = new Map<string, string>()
    for (const c of list) {
      const raw = c.platforms?.[chain.platform]
      if (typeof raw !== 'string' || raw.length < 32) continue
      out.set(c.id, chain.addressKind === 'solana' ? raw : raw.toLowerCase())
    }
    if (chain.native) out.set(chain.native.coinId, chain.native.address)
    return out
  })
}

/** The largest stablecoins, including bridged copies and yield-bearing ones, to leave out of "all tokens" unless asked for. */
function stablecoinIds(): Promise<Set<string>> {
  return cached('stablecoin-ids', 6 * HOUR, async () => {
    const lists = await Promise.all(
      ['stablecoins', 'bridged-stablecoins', 'yield-bearing-stablecoins'].map((category) =>
        cg<{ id: string }[]>('/coins/markets', { vs_currency: 'usd', category, per_page: 250 }, 6 * HOUR).catch(() => []),
      ),
    )
    return new Set(lists.flat().map((c) => c.id))
  })
}

/** Liquidity and logo for each address CoinGecko's onchain data knows on this chain, 30 at a time. */
async function onchainMeta(chain: Chain, addresses: string[]) {
  const out = new Map<string, { liquidityUsd: number | null; image: string | null }>()
  const parts: string[][] = []
  for (let i = 0; i < addresses.length; i += 30) parts.push(addresses.slice(i, i + 30))
  const lists = await Promise.all(
    parts.map((part) =>
      cg<{ data: JsonApiItem<TokenAttributes>[] }>(`/onchain/networks/${chain.id}/tokens/multi/${part.join(',')}`, {}, 10 * 60_000).then(
        (r) => r.data,
        () => null,
      ),
    ),
  )
  // If every lookup failed, say nothing about which tokens exist rather than dropping all of them.
  if (lists.every((l) => l === null)) return null
  for (const d of lists.flat()) {
    if (!d) continue
    const a = d.attributes
    out.set(chain.addressKind === 'solana' ? a.address : a.address.toLowerCase(), {
      liquidityUsd: chain.orderBook ? null : n(a.total_reserve_in_usd),
      image: a.image_url && !a.image_url.includes('missing') ? a.image_url : null,
    })
  }
  return out
}

interface CoinMarketRow {
  id: string
  symbol: string
  name: string
  image: string | null
  current_price: number | null
  market_cap: number | null
  total_volume: number | null
  price_change_percentage_24h: number | null
}

export const CHAIN_PAGE_SIZE = 50
export const CHAIN_MAX_PAGE = 10
/**
 * Below this much liquidity in the chain's own pools, a coin is left out. Big coins are bridged to many chains, and
 * a thin copy would rank high on worldwide market value while the check calls it very thin and high risk.
 */
export const CHAIN_MIN_LIQUIDITY_USD = VERY_THIN_USD

/**
 * Every coin in the chain's CoinGecko category, largest market value first, that has a contract on the chain with
 * at least CHAIN_MIN_LIQUIDITY_USD in its pools there (so its token page and check work). Stablecoins are left out
 * unless asked for.
 */
export async function chainTokens(id: ChainId, page: number, withStablecoins: boolean) {
  const chain = chainById(id)
  const [coins, addresses, stables] = await Promise.all([
    cg<CoinMarketRow[]>(
      '/coins/markets',
      { vs_currency: 'usd', category: chain.category, order: 'market_cap_desc', per_page: CHAIN_PAGE_SIZE, page, price_change_percentage: '24h' },
      5 * 60_000,
    ),
    platformAddresses(chain),
    withStablecoins ? Promise.resolve(new Set<string>()) : stablecoinIds().catch(() => new Set<string>()),
  ])
  const candidates = coins
    .filter((c) => !stables.has(c.id))
    .map((c) => ({ c, address: addresses.get(c.id) }))
    .filter((x): x is { c: CoinMarketRow; address: string } => Boolean(x.address))
  const meta = await onchainMeta(chain, [...new Set(candidates.map((x) => x.address))])
  const seen = new Set<string>()
  const tokens = []
  for (const { c, address } of candidates) {
    if (seen.has(address)) continue
    const m = meta?.get(address)
    if (meta && (!m || (!chain.orderBook && (m.liquidityUsd ?? 0) < CHAIN_MIN_LIQUIDITY_USD))) continue
    seen.add(address)
    tokens.push({
      address,
      coinId: c.id,
      symbol: c.symbol.toUpperCase(),
      name: c.name,
      image: c.image ?? m?.image ?? null,
      priceUsd: n(c.current_price),
      change24hPct: n(c.price_change_percentage_24h),
      marketCapUsd: n(c.market_cap),
      volume24hUsd: n(c.total_volume),
      /** Liquidity in this chain's pools only. Null on order-book chains. */
      liquidityUsd: m?.liquidityUsd ?? null,
    })
  }
  return {
    chain: publicChain(chain),
    page,
    hasMore: coins.length === CHAIN_PAGE_SIZE && page < CHAIN_MAX_PAGE,
    withStablecoins,
    tokens,
    attribution: ATTRIBUTION,
  }
}

/**
 * The chains where a 0x address has pools, from CoinGecko's onchain search: Base first (Alioth can practice-trade
 * there), then the rest by liquidity. Solana mints need no lookup.
 */
export async function networksFor(address: string): Promise<ChainId[]> {
  const res = await cg<{ data: JsonApiItem<{ address: string; reserve_in_usd: string | null; volume_usd?: { h24?: string | null } }>[] }>(
    '/onchain/search/pools',
    { query: address },
    10 * 60_000,
  )
  const score = new Map<ChainId, number>()
  for (const p of res.data) {
    // Pool ids are "<network>_<pool address>". Match the whole prefix so "arbitrum" doesn't claim "arbitrum_nova".
    const chain = CHAINS.find((c) => p.id === `${c.id}_${p.attributes.address}`)
    if (!chain) continue
    const weight = chain.orderBook ? (n(p.attributes.volume_usd?.h24) ?? 0) : (n(p.attributes.reserve_in_usd) ?? 0)
    score.set(chain.id, (score.get(chain.id) ?? 0) + weight)
  }
  return [...score.keys()].sort((a, b) => (a === 'base' ? -1 : b === 'base' ? 1 : score.get(b)! - score.get(a)!))
}
