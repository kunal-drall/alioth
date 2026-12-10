// Creates the devnet-only keypair that pays practice-trade fees, writes it into server/.env
// (never printed), and asks the devnet faucet for SOL. Run: npm run sponsor:new
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { webcrypto } from 'node:crypto'
import { createKeyPairSignerFromPrivateKeyBytes, getAddressEncoder } from '@solana/kit'

const ENV_FILE = new URL('../.env', import.meta.url)
const current = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8') : ''
if (/^DEVNET_SPONSOR_SECRET_KEY=\S+/m.test(current)) {
  console.log('DEVNET_SPONSOR_SECRET_KEY is already set in server/.env. Delete that line first to make a new one.')
  process.exit(0)
}

const seed = webcrypto.getRandomValues(new Uint8Array(32))
const signer = await createKeyPairSignerFromPrivateKeyBytes(seed)
const secret = [...seed, ...getAddressEncoder().encode(signer.address)] // solana-keygen 64-byte format
const line = `DEVNET_SPONSOR_SECRET_KEY=${JSON.stringify(secret)}`
const next = /^DEVNET_SPONSOR_SECRET_KEY=.*$/m.test(current)
  ? current.replace(/^DEVNET_SPONSOR_SECRET_KEY=.*$/m, line)
  : `${current}${current && !current.endsWith('\n') ? '\n' : ''}${line}\n`
writeFileSync(ENV_FILE, next, { mode: 0o600 })
console.log(`Devnet sponsor address: ${signer.address}`)

const rpc = process.env.SOLANA_DEVNET_RPC_URL || 'https://api.devnet.solana.com'
const res = await fetch(rpc, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'requestAirdrop', params: [signer.address, 1_000_000_000] }),
}).then((r) => r.json() as Promise<{ result?: string; error?: { message: string } }>)
if (res.result) console.log(`Requested 1 devnet SOL (tx ${res.result}).`)
else console.log(`Devnet faucet refused (${res.error?.message ?? 'unknown'}). Fund it at https://faucet.solana.com with the address above.`)
