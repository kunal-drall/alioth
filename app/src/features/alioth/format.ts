// Number formatting tuned for crypto: tiny prices keep their significant digits, big numbers get compact.
import { type ChainId, isChainId } from '@/features/alioth/chains'

export function usd(value: number | null | undefined, opts: { compact?: boolean; sign?: boolean } = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  // A value that rounds to $0.00 gets no sign, so it never reads "−$0.00".
  const shown = Math.abs(value) < 0.005 ? 0 : value
  const sign = opts.sign && shown > 0 ? '+' : shown < 0 ? '−' : ''
  const v = Math.abs(shown)
  if (opts.compact && v >= 1_000) {
    const units: [number, string][] = [
      [1e12, 'T'],
      [1e9, 'B'],
      [1e6, 'M'],
      [1e3, 'K'],
    ]
    for (const [size, suffix] of units)
      if (v >= size) return `${sign}$${(v / size).toFixed(v / size >= 100 ? 0 : 1)}${suffix}`
  }
  return `${sign}$${v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
}

/** Prices: 2 decimals above $1, otherwise 4 significant digits ($0.00001234). */
export function price(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  if (value >= 1) return `$${value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  if (value === 0) return '$0'
  return `$${Number(value.toPrecision(4)).toLocaleString('en-US', { maximumSignificantDigits: 4, maximumFractionDigits: 12 })}`
}

export function pct(value: number | null | undefined, opts: { sign?: boolean; digits?: number } = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const digits = opts.digits ?? (Math.abs(value) < 10 ? 2 : 1)
  const shown = Math.abs(value) < 0.5 / 10 ** digits ? 0 : value
  const sign = opts.sign !== false && shown > 0 ? '+' : shown < 0 ? '−' : ''
  return `${sign}${Math.abs(value).toFixed(digits)}%`
}

export function amount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const v = Math.abs(value)
  if (v >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (v >= 1_000) return value.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (v >= 1) return value.toLocaleString('en-US', { maximumFractionDigits: 4 })
  return Number(value.toPrecision(4)).toString()
}

export function shortAddress(address: string): string {
  return address.length > 10 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address
}

export function timeAgo(unixSeconds: number | null | undefined): string {
  if (!unixSeconds) return ''
  const s = Math.max(0, Math.floor(Date.now() / 1000 - unixSeconds))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86_400)}d ago`
}

export function changeTone(value: number | null | undefined): 'up' | 'down' | 'flat' {
  if (value === null || value === undefined || Math.abs(value) < 0.005) return 'flat'
  return value > 0 ? 'up' : 'down'
}

const SOLANA_ADDRESS = /[1-9A-HJ-NP-Za-km-z]{32,44}/
const EVM_ADDRESS = /0x[0-9a-fA-F]{40}/

/**
 * Base is the only EVM network Alioth trades on (practice only for now), so a 0x token in a trade or a holding is a
 * Base token. Tokens on other chains travel with their network: see chains.ts.
 */
export const isBaseToken = (address: string) => /^0x[0-9a-fA-F]{40}$/.test(address)

// Not followed by more hex, so the first 32 digits of an EVM address don't count.
const HYPERCORE_TOKEN = /0x[0-9a-fA-F]{32}(?![0-9a-fA-F])/

/** Sites whose links are about one chain. */
const SITE_CHAINS: [RegExp, ChainId][] = [
  [/\b(solscan\.io|solana\.fm|explorer\.solana\.com|pump\.fun|jup\.ag|raydium\.io)\//i, 'solana'],
  [/\bbasescan\.org\//i, 'base'],
  [/\barbiscan\.io\//i, 'arbitrum'],
  [/\b(www\.)?etherscan\.io\//i, 'eth'],
  [/\bbscscan\.com\//i, 'bsc'],
]
/** Chain names other sites use for chains Alioth covers, where they differ from Alioth's (CoinGecko's) ids. */
const CHAIN_ALIASES: Record<string, ChainId> = { ethereum: 'eth', bnb: 'bsc', arbitrum_one: 'arbitrum' }

/** The chain a link names: GeckoTerminal, DEX Screener and Alioth's site put it in the path, Birdeye in ?chain=. */
function chainInLink(text: string): ChainId | undefined {
  const named =
    text.match(
      /(?:geckoterminal\.com|dexscreener\.com|alioth\.fun|alioth-sigma\.vercel\.app)\/([a-z_-]+)\/[0-9a-zA-Z]/i,
    )?.[1] ?? text.match(/[?&]chain=([a-z_-]+)/i)?.[1]
  const id = named?.toLowerCase()
  if (id) {
    const chain = CHAIN_ALIASES[id] ?? id
    if (isChainId(chain)) return chain
  }
  return SITE_CHAINS.find(([site]) => site.test(text))?.[1]
}

/**
 * Pull an address out of whatever was shared, scanned or pasted: a bare Solana, EVM or Hyperliquid address, a Solana
 * Pay URL (solana:<recipient>?spl-token=<mint>), or a link from an explorer or DEX that contains one, with the chain
 * the link names. It may be a token, a pool or a wallet: the server's lookup tells which.
 */
export function extractAddress(input: string): { address: string; network?: ChainId } | null {
  const text = input.trim()
  const network = chainInLink(text)
  const splToken = text.match(/[?&]spl-token=([1-9A-HJ-NP-Za-km-z]{32,44})/)
  if (splToken?.[1]) return { address: splToken[1], network: 'solana' }
  // Before Solana: hex digits other than 0 are valid base58, so part of a 0x address can look like a mint.
  const evm = text.match(new RegExp(EVM_ADDRESS.source, 'g'))
  if (evm) return { address: evm[evm.length - 1]!.toLowerCase(), network }
  const hyper = text.match(new RegExp(HYPERCORE_TOKEN.source, 'g'))
  if (hyper) return { address: hyper[hyper.length - 1]!.toLowerCase(), network: 'hyperliquid' }
  const all = text.match(new RegExp(SOLANA_ADDRESS.source, 'g'))
  if (!all) return null
  // In URLs the token is usually the last path segment (e.g. .../token/<mint>).
  return { address: all[all.length - 1]!, network: 'solana' }
}
