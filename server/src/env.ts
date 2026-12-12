// Runtime configuration. Secrets come only from the environment (or a local .env that is never committed).
try {
  process.loadEnvFile('.env')
} catch {
  // No .env file: rely on the real environment (e.g. the hosting provider's variables).
}

function num(name: string, fallback: number): number {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isFinite(value)) throw new Error(`${name} must be a number`)
  return value
}

const plan = (process.env.COINGECKO_PLAN ?? 'pro').toLowerCase()
if (plan !== 'pro' && plan !== 'demo') throw new Error('COINGECKO_PLAN must be "pro" or "demo"')

export const env = {
  port: num('PORT', 8790),
  coingecko: {
    apiKey: process.env.COINGECKO_API_KEY ?? '',
    plan: plan as 'pro' | 'demo',
  },
  solana: {
    mainnetRpcUrl: process.env.SOLANA_MAINNET_RPC_URL || 'https://api.mainnet-beta.solana.com',
    devnetRpcUrl: process.env.SOLANA_DEVNET_RPC_URL || 'https://api.devnet.solana.com',
    // Devnet-only keypair that pays network fees for practice trades. JSON byte array (solana-keygen format).
    devnetSponsorSecretKey: process.env.DEVNET_SPONSOR_SECRET_KEY ?? '',
  },
  jupiter: {
    baseUrl: (process.env.JUPITER_BASE_URL || 'https://lite-api.jup.ag/swap/v1').replace(/\/$/, ''),
    apiKey: process.env.JUPITER_API_KEY ?? '',
  },
  // Alioth's own fee in basis points. 0 during the alpha; shown on every quote and receipt either way.
  aliothFeeBps: num('ALIOTH_FEE_BPS', 0),
  /**
   * Runs the autopilot strategies on a timer. On by default on Railway and off elsewhere, so a local server that
   * shares the fee wallet doesn't trade for them as well. AUTOPILOT=on or AUTOPILOT=off overrides.
   */
  autopilot: process.env.AUTOPILOT ? process.env.AUTOPILOT === 'on' : Boolean(process.env.RAILWAY_ENVIRONMENT_ID),
  rateLimitPerMinute: num('RATE_LIMIT_PER_MINUTE', 240),
  /**
   * Websites allowed to call the API from a browser: the Alioth site's address pages (alioth.fun/<token>).
   * Comma-separated, e.g. to add a custom domain. Off Railway, any http://localhost port is allowed too.
   */
  webOrigins: (process.env.WEB_ORIGINS || 'https://alioth.fun,https://www.alioth.fun,https://alioth-sigma.vercel.app')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean),
  // Coinbase Onramp (card purchases). A CDP Secret API key: never shipped in the app.
  cdp: {
    apiKeyId: process.env.CDP_API_KEY_ID ?? '',
    apiKeySecret: (process.env.CDP_API_KEY_SECRET ?? '').replace(/\\n/g, '\n'),
    // "true" runs every purchase as a Coinbase sandbox transaction: the full flow, no charge.
    sandbox: process.env.CDP_ONRAMP_SANDBOX === 'true',
    // Optional: where Coinbase sends the user afterwards. Must be on the CDP portal's Onramp allowlist.
    redirectUrl: process.env.CDP_ONRAMP_REDIRECT_URL ?? '',
  },
} as const

export class ConfigError extends Error {}

export function assertCoinGeckoConfigured(): void {
  if (!env.coingecko.apiKey) {
    throw new ConfigError('Market data is not configured on this server (COINGECKO_API_KEY).')
  }
}
