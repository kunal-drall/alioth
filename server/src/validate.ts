// Input validation for anything that ends up in an upstream URL path.

export class BadRequest extends Error {}

const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const SOLANA_SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/

export function solanaAddress(value: string | undefined, name = 'address'): string {
  if (!value || !SOLANA_ADDRESS.test(value)) throw new BadRequest(`${name} must be a Solana address`)
  return value
}

export function solanaAddresses(value: string | undefined, max: number, name = 'addresses'): string[] {
  const list = (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (list.length === 0) throw new BadRequest(`${name} is required`)
  if (list.length > max) throw new BadRequest(`${name} accepts at most ${max} addresses`)
  return [...new Set(list.map((a) => solanaAddress(a, name)))]
}

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/

/**
 * A token on a network Alioth covers: a Solana mint, or a Base contract address (0x…, lowercased, the form
 * CoinGecko uses). Base is the only EVM network for now, so a 0x address means Base.
 */
export function tokenAddress(value: string | undefined, name = 'address'): string {
  if (value && EVM_ADDRESS.test(value)) return value.toLowerCase()
  if (!value || !SOLANA_ADDRESS.test(value)) throw new BadRequest(`${name} must be a Solana or Base token address`)
  return value
}

const HYPERCORE_TOKEN = /^0x[0-9a-fA-F]{32}$/

/** A wallet whose holdings CoinGecko can report: a Solana address, or an EVM one (lowercased). */
export function walletAddress(value: string | undefined, name = 'address'): string {
  if (value && EVM_ADDRESS.test(value)) return value.toLowerCase()
  if (!value || !SOLANA_ADDRESS.test(value)) throw new BadRequest(`${name} must be a Solana or EVM wallet address`)
  return value
}

/** A token address in the form one chain uses: a Solana mint, an EVM contract or a Hyperliquid spot token id. */
export function chainTokenAddress(value: string | undefined, kind: 'solana' | 'evm' | 'hypercore', chainName: string, name = 'address'): string {
  const ok = kind === 'solana' ? SOLANA_ADDRESS : kind === 'evm' ? EVM_ADDRESS : HYPERCORE_TOKEN
  if (!value || !ok.test(value)) throw new BadRequest(`${name} must be a token address on ${chainName}`)
  return kind === 'solana' ? value : value.toLowerCase()
}

export function tokenAddresses(value: string | undefined, max: number, name = 'addresses'): string[] {
  const list = (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (list.length === 0) throw new BadRequest(`${name} is required`)
  if (list.length > max) throw new BadRequest(`${name} accepts at most ${max} addresses`)
  return [...new Set(list.map((a) => tokenAddress(a, name)))]
}

export function signature(value: string | undefined): string {
  if (!value || !SOLANA_SIGNATURE.test(value)) throw new BadRequest('signature must be a Solana transaction signature')
  return value
}

export function slug(value: string | undefined, name = 'id'): string {
  if (!value || !SLUG.test(value)) throw new BadRequest(`${name} is invalid`)
  return value
}

export function oneOf<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  if (value === undefined || value === '') return fallback
  if ((allowed as readonly string[]).includes(value)) return value as T
  throw new BadRequest(`must be one of: ${allowed.join(', ')}`)
}

export function positiveInt(value: string | number | undefined, name: string, max = Number.MAX_SAFE_INTEGER): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isSafeInteger(n) || n <= 0 || n > max) throw new BadRequest(`${name} must be a positive integer`)
  return n
}

export function positiveNumber(value: unknown, name: string, max = 1e12): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n <= 0 || n > max) throw new BadRequest(`${name} must be a positive number`)
  return n
}
