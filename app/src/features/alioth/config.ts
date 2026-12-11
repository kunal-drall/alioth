// Public configuration. Nothing here is secret: the CoinGecko key lives only on the Alioth server.
// Set EXPO_PUBLIC_ALIOTH_API_URL in app/.env (see app/.env.example) before building an APK.
export const API_URL = (process.env.EXPO_PUBLIC_ALIOTH_API_URL ?? 'http://localhost:8790').replace(/\/$/, '')

// CoinGecko's image hosts refuse Android's HTTP client, so their logos load through the Alioth server.
const COINGECKO_LOGO = /^https:\/\/(coin-images\.coingecko\.com|assets\.coingecko\.com|assets\.geckoterminal\.com)\//
export function logoUri(uri: string): string {
  return COINGECKO_LOGO.test(uri) ? `${API_URL}/logo?url=${encodeURIComponent(uri)}` : uri
}

/** Wrapped SOL: Jupiter wraps and unwraps native SOL around a swap. */
export const SOL_MINT = 'So11111111111111111111111111111111111111112'
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const USDC_DECIMALS = 6
export const COINGECKO_API_URL = 'https://www.coingecko.com/en/api'

export const MAINNET_CLUSTER_ID = 'solana:mainnet'
export const DEVNET_CLUSTER_ID = 'solana:devnet'

// Seeker (SKR) on Solana, per CoinGecko's coin page for `seeker` (homepage solanamobile.com).
export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
