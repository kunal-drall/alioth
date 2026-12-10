// Minimal JSON-RPC helper for reads where @solana/kit's typed client would add little.
import { UpstreamError } from './coingecko.js'

export async function rpcCall<T>(url: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new UpstreamError(`Solana RPC ${res.status} on ${method}`, res.status, 'solana')
  const body = (await res.json()) as { result?: T; error?: { code: number; message: string } }
  if (body.error) throw new UpstreamError(`Solana RPC error on ${method}: ${body.error.message}`, 502, 'solana')
  return body.result as T
}

export const WSOL_MINT = 'So11111111111111111111111111111111111111112'
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const LAMPORTS_PER_SOL = 1_000_000_000
/** Rent-exempt deposit for a standard SPL token account (165 bytes). */
export const TOKEN_ACCOUNT_RENT_LAMPORTS = 2_039_280
