// What an address someone shared, scanned or typed is: a token on one of Alioth's chains, a trading pool (opened as
// its token) or a wallet. One CoinGecko pool search covers tokens and pools on every chain. A Solana address that
// matches neither is looked up on chain; an EVM one is taken to be a wallet, since there is no EVM node to ask.
import { CHAINS, type ChainId } from './chains.js'
import { cg, type JsonApiItem } from './coingecko.js'
import { env } from './env.js'
import { n } from './market.js'
import { rpcCall } from './solana-rpc.js'
import { BadRequest } from './validate.js'

export type AddressFamily = 'solana' | 'evm' | 'hypercore'

export type Lookup =
  | { kind: 'token'; address: string; network: ChainId; via: 'token' | 'pool' | 'token-account' }
  | { kind: 'wallet'; address: string; family: 'solana' | 'evm' }
  | { kind: 'none'; address: string }

const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/
const HYPERCORE_TOKEN = /^0x[0-9a-fA-F]{32}$/

export function addressFamily(value: string | undefined): AddressFamily {
  if (value && EVM_ADDRESS.test(value)) return 'evm'
  if (value && HYPERCORE_TOKEN.test(value)) return 'hypercore'
  if (value && SOLANA_ADDRESS.test(value)) return 'solana'
  throw new BadRequest('address must be a Solana, EVM or Hyperliquid address')
}

type PoolHit = JsonApiItem<{ address: string; reserve_in_usd: string | null; volume_usd?: { h24?: string | null } }>

/**
 * Read a pool search for one address. Pure, so the tests can feed it saved responses.
 * Returns the token the address is (or the base token of the pool it is), or null when it is neither.
 */
export function fromPoolSearch(raw: string, family: 'solana' | 'evm', pools: PoolHit[], hint?: ChainId): Extract<Lookup, { kind: 'token' }> | null {
  // CoinGecko writes EVM addresses in lowercase; Solana addresses are case-sensitive.
  const address = family === 'solana' ? raw : raw.toLowerCase()
  const same = (a: string | undefined) => (a === undefined ? false : family === 'solana' ? a === address : a.toLowerCase() === address)
  const hits = pools.flatMap((p) => {
    // Pool ids are "<network>_<pool address>". Match the whole prefix so "arbitrum" doesn't claim "arbitrum_nova".
    const chain = CHAINS.find((c) => p.id === `${c.id}_${p.attributes.address}`)
    return chain ? [{ chain, p }] : []
  })
  const tokenOn = (id: string | undefined, chain: ChainId) => (id?.startsWith(`${chain}_`) ? id.slice(chain.length + 1) : undefined)
  const rel = (p: PoolHit, key: 'base_token' | 'quote_token') => {
    const d = p.relationships?.[key]?.data
    return d && !Array.isArray(d) ? d.id : undefined
  }

  // A pool address (a DEX Screener or GeckoTerminal link): open the token the pool is for.
  const asPool = hits.filter((h) => same(h.p.attributes.address))
  const pool = asPool.find((h) => h.chain.id === hint) ?? asPool[0]
  if (pool) {
    const base = tokenOn(rel(pool.p, 'base_token'), pool.chain.id)
    if (base) return { kind: 'token', address: base, network: pool.chain.id, via: 'pool' }
  }

  // A token: pick its chain from the hint, or where it has the most money in pools (trading, on an order book).
  const score = new Map<ChainId, number>()
  for (const { chain, p } of hits) {
    if (!same(tokenOn(rel(p, 'base_token'), chain.id)) && !same(tokenOn(rel(p, 'quote_token'), chain.id))) continue
    const weight = chain.orderBook ? (n(p.attributes.volume_usd?.h24) ?? 0) : (n(p.attributes.reserve_in_usd) ?? 0)
    score.set(chain.id, (score.get(chain.id) ?? 0) + weight)
  }
  if (score.size === 0) return null
  const network = hint && score.has(hint) ? hint : [...score.entries()].sort((a, b) => b[1] - a[1])[0]![0]
  return { kind: 'token', address, network, via: 'token' }
}

const SYSTEM_PROGRAM = '11111111111111111111111111111111'
const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']

interface ParsedAccount {
  owner: string
  executable: boolean
  data: { parsed?: { type?: string; info?: { mint?: string } } } | unknown
}

/** A Solana address with no pools: a mint without a market yet, a token account, a wallet, or something else. */
async function solanaAccount(address: string): Promise<Lookup> {
  let account: ParsedAccount | null
  try {
    const res = await rpcCall<{ value: ParsedAccount | null }>(env.solana.mainnetRpcUrl, 'getAccountInfo', [address, { encoding: 'jsonParsed' }])
    account = res.value
  } catch {
    // The node is down or rate-limited. Most addresses people share that have no pools are wallets.
    return { kind: 'wallet', address, family: 'solana' }
  }
  // No account at all: a wallet that holds no SOL yet (it may still be shown tokens it was sent).
  if (!account || account.owner === SYSTEM_PROGRAM) return { kind: 'wallet', address, family: 'solana' }
  if (TOKEN_PROGRAMS.includes(account.owner)) {
    const parsed = (account.data as { parsed?: { type?: string; info?: { mint?: string } } }).parsed
    if (parsed?.type === 'mint') return { kind: 'token', address, network: 'solana', via: 'token' }
    const mint = parsed?.info?.mint
    if (parsed?.type === 'account' && mint && SOLANA_ADDRESS.test(mint)) return { kind: 'token', address: mint, network: 'solana', via: 'token-account' }
  }
  return { kind: 'none', address }
}

export async function lookup(raw: string, hint?: ChainId): Promise<Lookup> {
  const family = addressFamily(raw)
  if (family === 'hypercore') return { kind: 'token', address: raw.toLowerCase(), network: 'hyperliquid', via: 'token' }
  const address = family === 'solana' ? raw : raw.toLowerCase()
  const res = await cg<{ data: PoolHit[] }>('/onchain/search/pools', { query: address }, 10 * 60_000)
  const found = fromPoolSearch(address, family, res.data, hint)
  if (found) return found
  if (family === 'solana') return solanaAccount(address)
  return { kind: 'wallet', address, family: 'evm' }
}
