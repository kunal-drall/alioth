// Token logos, fetched on the phone's behalf.
// CoinGecko's image hosts refuse Android's HTTP client (assets.geckoterminal.com answers okhttp
// with 403), so the app loads logos through here. Only CoinGecko's own image hosts are allowed,
// over HTTPS with no redirects, so this cannot be pointed at anything else.

const HOSTS = new Set(['coin-images.coingecko.com', 'assets.coingecko.com', 'assets.geckoterminal.com'])
// Formats React Native draws on Android. SVG is refused: it can't be drawn and can carry script.
const TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
const MAX_BYTES = 1_000_000
const MAX_ENTRIES = 500
const TTL_MS = 24 * 60 * 60_000
const BROWSER_UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'

export class LogoError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 415 | 502,
  ) {
    super(message)
  }
}

export interface Logo {
  body: ArrayBuffer
  type: string
  at: number
}

const store = new Map<string, Logo>()
const loading = new Map<string, Promise<Logo>>()

export function logoUrl(raw: string | undefined): URL {
  let u: URL
  try {
    u = new URL(raw ?? '')
  } catch {
    throw new LogoError('url must be a CoinGecko image URL', 400)
  }
  if (u.protocol !== 'https:' || !HOSTS.has(u.hostname) || u.port || u.username || u.password) {
    throw new LogoError('url must be a CoinGecko image URL', 400)
  }
  return u
}

async function load(u: URL): Promise<Logo> {
  const res = await fetch(u, {
    headers: { 'user-agent': BROWSER_UA, accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8' },
    redirect: 'manual',
    signal: AbortSignal.timeout(8_000),
  }).catch(() => null)
  if (!res) throw new LogoError('The logo host did not answer.', 502)
  if (res.status === 404) throw new LogoError('No logo at that URL.', 404)
  if (!res.ok) throw new LogoError(`The logo host answered ${res.status}.`, 502)
  const type = (res.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase()
  if (!TYPES.has(type)) throw new LogoError('That logo is not a PNG, JPEG, WebP or GIF.', 415)
  if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) throw new LogoError('That logo is too large.', 415)
  const body = await res.arrayBuffer()
  if (body.byteLength > MAX_BYTES) throw new LogoError('That logo is too large.', 415)
  return { body, type, at: Date.now() }
}

/** The logo at a CoinGecko image URL, from memory when fetched in the last day. */
export async function logo(raw: string | undefined): Promise<Logo> {
  const u = logoUrl(raw)
  const key = u.href
  const hit = store.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) {
    store.delete(key)
    store.set(key, hit) // most recently used goes last
    return hit
  }
  let pending = loading.get(key)
  if (!pending) {
    pending = load(u).finally(() => loading.delete(key))
    loading.set(key, pending)
  }
  const fresh = await pending
  store.set(key, fresh)
  if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value!)
  return fresh
}
