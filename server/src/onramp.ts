// Card purchases through Coinbase Onramp. The server holds the CDP secret key and creates a single-use session URL;
// Coinbase runs the payment and the identity checks, and sends the crypto straight to the user's own wallet.
import { generateJwt } from '@coinbase/cdp-sdk/auth'

import { UpstreamError } from './coingecko.js'
import { ConfigError, env } from './env.js'

const HOST = 'api.cdp.coinbase.com'
const PATH = '/platform/v2/onramp/sessions'

export const ONRAMP_ASSETS = ['USDC', 'SOL'] as const
export type OnrampAsset = (typeof ONRAMP_ASSETS)[number]

export function onrampConfigured(): boolean {
  return Boolean(env.cdp.apiKeyId && env.cdp.apiKeySecret)
}

/** A plain IPv4 or IPv6 address, or null: anything else is not sent to Coinbase. */
export function plainIp(raw: string | undefined): string | null {
  const ip = raw?.trim() ?? ''
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && ip.split('.').every((p) => Number(p) <= 255)) return ip
  if (/^[0-9a-fA-F:]{2,45}$/.test(ip) && ip.includes(':')) return ip
  return null
}

export async function createOnrampSession(input: {
  wallet: string
  asset: OnrampAsset
  amountUsd: number | null
  clientIp: string | null
}): Promise<{ url: string; asset: OnrampAsset; sandbox: boolean }> {
  if (!onrampConfigured()) throw new ConfigError('Card purchases are not set up on this server yet.')
  const jwt = await generateJwt({
    apiKeyId: env.cdp.apiKeyId,
    apiKeySecret: env.cdp.apiKeySecret,
    requestMethod: 'POST',
    requestHost: HOST,
    requestPath: PATH,
    expiresIn: 120,
  })
  const body: Record<string, string> = {
    purchaseCurrency: input.asset,
    destinationNetwork: 'solana',
    destinationAddress: input.wallet,
    // Under 50 characters. "sandbox-" makes Coinbase run the whole flow without charging the card.
    partnerUserRef: env.cdp.sandbox ? `sandbox-${input.wallet.slice(0, 40)}` : input.wallet,
  }
  if (input.amountUsd) {
    body.paymentAmount = input.amountUsd.toFixed(2)
    body.paymentCurrency = 'USD'
  }
  // Binds the single-use URL to the person who asked for it, so a link can't be generated and handed to someone else.
  if (input.clientIp) body.clientIp = input.clientIp
  // Only when it is on the CDP portal's allowlist; otherwise the user closes the Coinbase tab to return.
  if (env.cdp.redirectUrl) body.redirectUrl = env.cdp.redirectUrl

  const res = await fetch(`https://${HOST}${PATH}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const json = (await res.json().catch(() => null)) as { session?: { onrampUrl?: string }; errorMessage?: string } | null
  const url = json?.session?.onrampUrl
  if (!res.ok || !url) {
    // Coinbase's message explains a refusal (unsupported asset or region, amount limits). It never contains our key.
    const detail = (json?.errorMessage ?? '').slice(0, 200)
    throw new UpstreamError(detail ? `Coinbase: ${detail}` : `Coinbase couldn't start a purchase (${res.status}).`, res.status, 'coinbase')
  }
  if (!url.startsWith('https://pay.coinbase.com/')) throw new UpstreamError('Coinbase returned an unexpected link.', 502, 'coinbase')
  return { url, asset: input.asset, sandbox: env.cdp.sandbox }
}
