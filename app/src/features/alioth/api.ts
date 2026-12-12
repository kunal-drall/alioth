// Typed client for the Alioth server. Every market number in the app comes through here from CoinGecko.
import type { ChainId, ChainMode } from '@/features/alioth/chains'
import { API_URL } from '@/features/alioth/config'

export interface Attribution {
  text: string
  url: string
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

// Android's network client never gives up on a stalled request. Stop after this long and report it like a lost
// connection (status 0), which callers already retry.
const TIMEOUT_MS = 30_000

export async function api<T>(
  path: string,
  init?: { method?: 'GET' | 'POST'; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  const outer = init?.signal
  const onAbort = () => controller.abort()
  if (outer?.aborted) controller.abort()
  else outer?.addEventListener('abort', onAbort)
  try {
    let res: Response
    try {
      res = await fetch(API_URL + path, {
        method: init?.method ?? 'GET',
        headers: init?.body
          ? { 'content-type': 'application/json', accept: 'application/json' }
          : { accept: 'application/json' },
        body: init?.body ? JSON.stringify(init.body) : undefined,
        signal: controller.signal,
      })
    } catch {
      throw new ApiError('Cannot reach Alioth right now. Check your connection.', 0)
    }
    const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null
    if (!res.ok) throw new ApiError(body?.error ?? `Request failed (${res.status})`, res.status)
    return body as T
  } finally {
    clearTimeout(timer)
    outer?.removeEventListener('abort', onAbort)
  }
}

// ---------- Response types (mirror server/src) ----------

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
  poolCreatedAt: string | null
  buys24h: number | null
  sells24h: number | null
}

export interface TokenList {
  tokens: TokenSummary[]
  attribution: Attribution
}

export interface ScreenerList {
  screeners: { id: string; title: string; description: string }[]
}

export interface ScreenerResult extends TokenList {
  id: string
  title: string
  description: string
}

export interface TokenDetail {
  /** A CoinGecko network id (see chains.ts). Added in 0.4.0 servers; derive it from the address otherwise. */
  network?: string
  /** True on order-book markets (Hyperliquid), where liquidityUsd is null. Added in 0.5.0 servers. */
  orderBook?: boolean
  token: {
    address: string
    symbol: string
    name: string
    decimals: number | null
    image: string | null
    priceUsd: number | null
    change24hPct: number | null
    liquidityUsd: number | null
    volume24hUsd: number | null
    fdvUsd: number | null
    marketCapUsd: number | null
    coingeckoId: string | null
  }
  about: {
    verified: boolean
    description: string | null
    websites: string[]
    twitter: string | null
    categories: string[]
    holderCount: number | null
    gtScore: number | null
  } | null
  pools: {
    address: string
    name: string
    liquidityUsd: number | null
    volume24hUsd: number | null
    createdAt: string | null
  }[]
  attribution: Attribution
}

export type FindingLevel = 'ok' | 'info' | 'warn' | 'risk'
export interface CheckResult {
  verdict: 'looks-standard' | 'be-careful' | 'high-risk'
  headline: string
  symbol: string
  findings: { id: string; level: FindingLevel; title: string; detail: string }[]
  attribution: Attribution
}

export type ChartRange = '1d' | '7d' | '30d' | '1y'
export interface ChartData {
  range: ChartRange
  points: [number, number][]
  attribution: Attribution
}

/** What a shared or typed address is. A pool comes back as the token it trades. */
export type Lookup =
  | { kind: 'token'; address: string; network: ChainId; via: 'token' | 'pool' | 'token-account' }
  | { kind: 'wallet'; address: string; family: 'solana' | 'evm' }
  | { kind: 'none'; address: string }

export interface WalletPortfolio {
  /** Absent from servers older than 0.5.0. */
  address?: string
  family?: 'solana' | 'evm'
  totalValueUsd: number | null
  /** Value per chain, largest first: only chains where the wallet holds something. */
  networks?: { network: string; valueUsd: number | null; holdings: number }[]
  realizedPnlUsd: number | null
  unrealizedPnlUsd: number | null
  holdings: {
    address: string
    network?: string
    /** The token page for this holding: a chain's own coin opens its wrapped version. Null when there is none. */
    tokenAddress?: string | null
    symbol: string
    name: string
    image: string | null
    native: boolean
    amount: number
    priceUsd: number | null
    valueUsd: number | null
    change24hPct: number | null
    avgBuyPriceUsd: number | null
    unrealizedPnlUsd: number | null
    realizedPnlUsd: number | null
  }[]
  movers: { symbol: string; address: string; changeUsd: number; changePct: number }[]
  attribution: Attribution
}

export interface PracticePortfolio {
  cluster: 'devnet'
  trades: {
    signature: string
    side: 'buy' | 'sell'
    mint: string
    symbol: string
    quantity: number
    priceUsd: number
    blockTime: number | null
  }[]
  positions: {
    mint: string
    symbol: string
    image: string | null
    quantity: number
    costUsd: number
    realizedUsd: number
    priceUsd: number | null
    valueUsd: number | null
    avgCostUsd: number | null
    unrealizedUsd: number | null
    /** Set when this is practice money put into an autopilot strategy (0.4.0 servers). */
    autopilot?: { id: string; name: string } | null
  }[]
  totals: { valueUsd: number; unrealizedUsd: number; realizedUsd: number }
  attribution: Attribution
}

export interface AutopilotStrategy {
  id: string
  name: string
  /** The holding's symbol when you put practice money into the strategy. */
  symbol: string
  summary: string
  rules: string[]
  /** The strategy's devnet wallet; practice orders for this address put money into the strategy. */
  wallet: string
  startUsd: number
  startedAt: string | null
  lastTradeAt: string | null
  valueUsd: number
  unitPriceUsd: number
  returnPct: number
  cashUsd: number
  holdings: {
    mint: string
    symbol: string
    image: string | null
    quantity: number
    priceUsd: number | null
    valueUsd: number
    sharePct: number
  }[]
  tradeCount: number
}

export interface AutopilotDetail extends AutopilotStrategy {
  trades: {
    signature: string
    side: 'buy' | 'sell'
    mint: string
    symbol: string
    quantity: number
    priceUsd: number
    usd: number
    reason: string | null
    at: string | null
  }[]
  attribution: Attribution
}

export interface StockList {
  stocks: {
    id: string
    symbol: string
    name: string
    image: string | null
    priceUsd: number | null
    change24hPct: number | null
    tokenizedMarketCapUsd: number | null
    volume24hUsd: number | null
  }[]
  attribution: Attribution
}

export interface StockDetail {
  id: string
  symbol: string
  name: string
  image: string | null
  tokenizedAvgPriceUsd: number | null
  change24hPct: number | null
  tokens: {
    mint: string
    symbol: string
    name: string
    issuer: string | null
    priceUsd: number | null
    liquidityUsd: number | null
    spreadVsAvgPct: number | null
    /** Price against the real share, or against the tokenized average when there is no reference. */
    premiumPct: number | null
    powers: IssuerPower[] | null
  }[]
  /** The share price stock perpetual markets track (their index price), median across venues. */
  reference: { priceUsd: number; venues: number; source: string } | null
  market: { open: boolean; label: string }
  rightsNote: string
  otherChains: number
  attribution: Attribution
}

export interface IssuerPower {
  level: 'warn' | 'info'
  title: string
  detail: string
}

export interface Why {
  /** insight: a dated CoinGecko insight. facts: a line computed from CoinGecko market data. */
  kind: 'insight' | 'facts'
  text: string
  postedAt: string | null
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
  liquidityUsd: number | null
  why: Why
}

export interface Movers {
  window: '24h' | '7d'
  gainers: DiscoverToken[]
  losers: DiscoverToken[]
  attribution: Attribution
}

export interface ChainSummary {
  id: ChainId
  name: string
  blurb: string
  mode: ChainMode
  orderBook: boolean
  image: string | null
}

export interface ChainList {
  chains: ChainSummary[]
  attribution: Attribution
}

/** A coin on one chain, from CoinGecko's category for that chain. Liquidity is in that chain's pools only. */
export interface ChainToken {
  address: string
  coinId: string
  symbol: string
  name: string
  image: string | null
  priceUsd: number | null
  change24hPct: number | null
  marketCapUsd: number | null
  volume24hUsd: number | null
  liquidityUsd: number | null
}

export interface ChainTokens {
  chain: ChainSummary
  page: number
  hasMore: boolean
  withStablecoins: boolean
  tokens: ChainToken[]
  attribution: Attribution
}

export interface ThemeSummary {
  id: string
  title: string
  blurb: string
  marketCapUsd: number | null
  change24hPct: number | null
  images: string[]
}

export interface ThemeList {
  themes: ThemeSummary[]
  attribution: Attribution
}

export interface ThemeDetail {
  id: string
  title: string
  blurb: string
  change24hPct: number | null
  tokens: DiscoverToken[]
  attribution: Attribution
}

export interface TokenStory {
  coinId: string | null
  why: Why & { detail: string | null }
  news: { title: string; url: string; source: string; postedAt: string }[]
  attribution: Attribution
}

export interface Quote {
  quoteId: string
  input: { mint: string; symbol: string; amount: number; usd: number | null; priceUsd: number | null }
  output: {
    mint: string
    symbol: string
    amount: number
    minAmount: number
    usdAtMarket: number | null
    priceUsd: number | null
    amountAtMarketPrice: number | null
  }
  costs: {
    aliothFeeBps: number
    aliothFeeUsd: number | null
    executionCostUsd: number | null
    executionCostPct: number | null
    priceImpactPct: number
    networkFeeMaxUsd: number | null
    tokenAccountDepositUsd: number | null
    tokenAccountDepositNote: string | null
    totalMaxUsd: number | null
  }
  slippageBps: number
  route: string[]
  expiresInSeconds: number
  attribution: Attribution
}

export interface SwapTx {
  quoteId: string
  transaction: string
  lastValidBlockHeight: number
}

export interface ReceiptLine {
  mint: string
  symbol: string
  amount: number
  priceUsd: number | null
  usd: number | null
}

export type Receipt =
  | { signature: string; status: 'failed'; error: string; explorerUrl: string }
  | {
      signature: string
      status: 'confirmed'
      blockTime: number | null
      sent: ReceiptLine[]
      received: ReceiptLine[]
      costs: {
        aliothFeeUsd: number | null
        aliothFeeBps: number
        executionCostUsd: number | null
        executionCostPct: number | null
        networkFeeUsd: number | null
        tokenAccountDepositUsd: number | null
        totalUsd: number | null
      }
      vsQuote: { quotedAmount: number; filledAmount: number; differencePct: number } | null
      priceSource: string
      explorerUrl: string
      attribution: Attribution
    }

export interface PracticeOrder {
  orderId: string
  cluster: 'devnet'
  transaction: string
  feePayer: string
  summary: { side: 'buy' | 'sell'; symbol: string; mint: string; quantity: number; priceUsd: number; usdAmount: number }
  memo: string
  attribution: Attribution
}

export interface PracticeSubmitResult {
  signature: string
  status: 'confirmed' | 'submitted'
  cluster: 'devnet'
  explorerUrl: string
  sponsoredBy: string
}

export interface Perks {
  seekerGenesisToken: boolean
  practiceDailyLimit: number
  /** Added in 0.4.0 servers. */
  practiceDailyLimitStandard?: number
  practiceDailyLimitSeeker?: number
  practiceUsedToday: number
  aliothFeeBps: number
}

export interface TransferPlan {
  transaction: string
  summary: {
    symbol: string
    amount: string
    to: string
    networkFeeSol: number
    createsAccount: boolean
    accountDepositSol: number
    notes: string[]
  }
  attribution: Attribution
}

export interface LeagueEntry {
  rank: number
  wallet: string
  name: string | null
  returnPct: number
  pnlUsd: number
  investedUsd: number
  trades: number
  seeker: boolean
  /** Set when the player is one of Alioth's autopilot strategies (0.4.0 servers). */
  autopilot?: string | null
}

export interface League {
  week: { start: string; end: string }
  players: number
  minTrades: number
  entries: LeagueEntry[]
  you: LeagueEntry | null
  /** Last week's final standings, valued at the prices when it ended. Null when nobody qualified. */
  lastWeek: { week: { start: string; end: string }; players: number; entries: LeagueEntry[] } | null
  attribution: Attribution
}

export interface EarnOption {
  id: string
  /** staking: earns network rewards (JitoSOL). lending: earns interest from borrowers (jlUSDC). */
  kind?: 'staking' | 'lending'
  mint: string
  symbol: string
  name: string
  image: string | null
  decimals: number
  priceUsd: number | null
  liquidityUsd: number | null
  title: string
  provider: string
  base: { mint: string; symbol: string; priceUsd: number | null; decimals?: number; native?: boolean }
  /** Measured from CoinGecko: how much more of the base one token was worth at the end of the period. */
  earned: { pct: number; days: number } | null
  /** A lending protocol's current yearly rate, which changes with demand to borrow. Not measured by Alioth. */
  rate?: {
    pct: number
    lendingPct: number
    rewardsPct: number
    source: string
    depositsUsd: number
    withdrawableUsd: number | null
  } | null
  /** Checked onchain: the provider's program mints the token on deposit. */
  mintedByProvider?: boolean | null
  valueInBase: number | null
}

export interface EarnOptions {
  options: EarnOption[]
  attribution: Attribution
}

export interface ServerHealth {
  ok: boolean
  coingeckoConfigured: boolean
  practiceSponsor: string | null
  aliothFeeBps: number
  /** Card purchases through Coinbase Onramp are set up on this server. */
  onrampConfigured?: boolean
  /** Coinbase runs purchases as sandbox transactions: the full flow, no charge. */
  onrampSandbox?: boolean
}

export interface OnrampSession {
  url: string
  asset: 'USDC' | 'SOL'
  sandbox: boolean
}
