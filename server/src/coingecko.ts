// Thin CoinGecko API client. The API key is added here, on the server, and never reaches the app.
import { cached } from './cache.js'
import { assertCoinGeckoConfigured, env } from './env.js'

const BASE_URL =
  env.coingecko.plan === 'pro' ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3'
const KEY_HEADER = env.coingecko.plan === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'

export class UpstreamError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly source: 'coingecko' | 'jupiter' | 'solana' | 'coinbase',
  ) {
    super(message)
  }
}

type Params = Record<string, string | number | boolean | undefined>

function buildUrl(path: string, params: Params): string {
  const url = new URL(BASE_URL + path)
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v))
  }
  return url.toString()
}

/** GET a CoinGecko endpoint, cached for `ttlMs`. `path` must already have its path segments validated. */
export function cg<T>(path: string, params: Params = {}, ttlMs = 30_000): Promise<T> {
  assertCoinGeckoConfigured()
  const url = buildUrl(path, params)
  return cached(url, ttlMs, async () => {
    const res = await fetch(url, {
      headers: { accept: 'application/json', [KEY_HEADER]: env.coingecko.apiKey },
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) {
      // Never echo the request URL or headers back: keep the key and internals out of error messages.
      const body = await res.text().catch(() => '')
      const detail = body.slice(0, 200).replace(/\s+/g, ' ')
      throw new UpstreamError(`CoinGecko ${res.status} on ${path}: ${detail}`, res.status, 'coingecko')
    }
    return (await res.json()) as T
  })
}

// ---------- Shapes we read (only the fields Alioth uses) ----------

export interface JsonApiItem<A> {
  id: string
  type: string
  attributes: A
  relationships?: Record<string, { data: { id: string; type: string } | { id: string; type: string }[] | null }>
}

export interface PoolAttributes {
  address: string
  name: string
  pool_created_at: string | null
  base_token_price_usd: string | null
  quote_token_price_usd: string | null
  fdv_usd: string | null
  market_cap_usd: string | null
  reserve_in_usd: string | null
  price_change_percentage: Partial<Record<'m5' | 'm15' | 'm30' | 'h1' | 'h6' | 'h24', string | null>>
  transactions: Partial<Record<'m5' | 'm15' | 'm30' | 'h1' | 'h6' | 'h24', { buys: number; sells: number; buyers?: number; sellers?: number }>>
  volume_usd: Partial<Record<'m5' | 'm15' | 'm30' | 'h1' | 'h6' | 'h24', string | null>>
}

export interface TokenAttributes {
  address: string
  name: string
  symbol: string
  decimals: number | null
  image_url: string | null
  coingecko_coin_id: string | null
  price_usd: string | null
  fdv_usd: string | null
  market_cap_usd: string | null
  total_reserve_in_usd: string | null
  volume_usd: { h24?: string | null }
  normalized_total_supply?: string | null
  launchpad_details?: LaunchpadDetails | null
}

export interface LaunchpadDetails {
  graduation_percentage: number | null
  completed: boolean | null
  completed_at?: string | null
}

export interface TokenInfoAttributes {
  address: string
  name: string
  symbol: string
  decimals: number | null
  image_url: string | null
  coingecko_coin_id: string | null
  websites: string[] | null
  twitter_handle: string | null
  telegram_handle: string | null
  description: string | null
  gt_score: number | null
  gt_verified: boolean | null
  categories: string[] | null
  holders: {
    count: number | null
    distribution_percentage: Record<string, string | null> | null
    last_updated?: string | null
  } | null
  mint_authority: string | null
  freeze_authority: string | null
  is_honeypot: string | boolean | null
  is_nsfw?: boolean | null
  developer_address?: string | null
  developer_holding_percentage: string | null
  launchpad_details?: LaunchpadDetails | null
}

export interface TopHolder {
  rank: number
  address: string
  label: string | null
  amount: string | null
  percentage: string | null
  value: string | null
}

export interface TradeAttributes {
  kind: 'buy' | 'sell'
  volume_in_usd: string | null
  block_timestamp: string
  tx_from_address: string
  is_anomalous?: boolean
}

export interface IncludedToken {
  id: string
  type: string
  attributes: { address: string; name: string; symbol: string; image_url: string | null; coingecko_coin_id: string | null; decimals?: number | null }
}
