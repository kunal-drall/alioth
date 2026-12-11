// Send SOL or any SPL / Token-2022 token from the user's wallet. The server builds the transaction and
// explains it; the user's wallet signs and sends it, so Alioth never holds funds.
import {
  address,
  type Address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  type Instruction,
  isOffCurveAddress,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'
import { env } from './env.js'
import { ATTRIBUTION, tokensMeta } from './market.js'
import { LAMPORTS_PER_SOL, rpcCall, TOKEN_ACCOUNT_RENT_LAMPORTS } from './solana-rpc.js'
import { BadRequest } from './validate.js'

export const NATIVE_SOL = 'native'
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EH5yWzVY4DnbXd3Lo3sCZ8kV8' as Address
const COMPUTE_BUDGET = 'ComputeBudget111111111111111111111111111111' as Address
// A small priority fee helps a transfer land when the network is busy: 50,000 CU at 20,000 µlamports = 1,000 lamports.
const CU_LIMIT = 50_000
const CU_PRICE_MICROLAMPORTS = 20_000n
const BASE_FEE_LAMPORTS = 5_000

function computeBudget(): Instruction[] {
  const limit = new Uint8Array(5)
  limit[0] = 2
  new DataView(limit.buffer).setUint32(1, CU_LIMIT, true)
  const price = new Uint8Array(9)
  price[0] = 3
  new DataView(price.buffer).setBigUint64(1, CU_PRICE_MICROLAMPORTS, true)
  return [
    { programAddress: COMPUTE_BUDGET, data: limit },
    { programAddress: COMPUTE_BUDGET, data: price },
  ]
}

interface ParsedAccount {
  owner: string
  lamports: number
  data: { program?: string; parsed?: { type: string; info: Record<string, unknown> & { extensions?: { extension: string; state?: Record<string, unknown> }[] } } } | string[]
}

async function accounts(addrs: string[]): Promise<(ParsedAccount | null)[]> {
  const res = await rpcCall<{ value: (ParsedAccount | null)[] }>(env.solana.mainnetRpcUrl, 'getMultipleAccounts', [addrs, { encoding: 'jsonParsed' }])
  return res.value
}

/** Decimal string -> base units, without floating point. */
export function toBaseUnits(amount: string, decimals: number): bigint {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(amount.trim())
  if (!m) throw new BadRequest('amount must be a positive number')
  const frac = m[2] ?? ''
  if (frac.length > decimals) throw new BadRequest(`amount has more than ${decimals} decimal places`)
  const units = BigInt(m[1]!) * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0')
  if (units <= 0n) throw new BadRequest('amount must be more than zero')
  return units
}

export interface TransferPlan {
  transaction: string
  summary: {
    symbol: string
    amount: string
    to: string
    networkFeeSol: number
    /** True when the recipient has never held this token: the sender pays a refundable account deposit. */
    createsAccount: boolean
    accountDepositSol: number
    notes: string[]
  }
  attribution: typeof ATTRIBUTION
}

export async function buildTransfer(input: { wallet: string; to: string; mint: string; amount: string }): Promise<TransferPlan> {
  if (input.to === input.wallet) throw new BadRequest('That is your own address. Enter the address you want to send to.')
  const wallet = address(input.wallet)
  const to = address(input.to)
  const signer = createNoopSigner(wallet)
  const notes: string[] = []
  const priorityFeeLamports = Number((BigInt(CU_LIMIT) * CU_PRICE_MICROLAMPORTS) / 1_000_000n)
  let instructions: Instruction[]
  let createsAccount = false
  let symbol = 'SOL'

  const [recipient] = await accounts([input.to])
  if (recipient && recipient.owner !== '11111111111111111111111111111111') {
    const program = (recipient.data as { program?: string }).program
    if (program === 'spl-token' || program === 'spl-token-2022')
      throw new BadRequest('That is a token account, not a wallet address. Ask the person for their wallet address.')
    throw new BadRequest('That address belongs to a program, not a person’s wallet. Sending to it could lose the funds.')
  }
  if (isOffCurveAddress(to)) throw new BadRequest('That address can’t receive tokens from a wallet app. Check it with the person you are paying.')

  if (input.mint === NATIVE_SOL) {
    const lamports = toBaseUnits(input.amount, 9)
    const [me] = await accounts([input.wallet])
    const balance = BigInt(me?.lamports ?? 0)
    const fees = BigInt(BASE_FEE_LAMPORTS + priorityFeeLamports)
    if (lamports + fees > balance) throw new BadRequest('Not enough SOL to send that amount and pay the network fee.')
    if (!recipient && lamports < 890_880n)
      throw new BadRequest('A new address needs at least 0.00089 SOL to exist on Solana. Send a little more.')
    instructions = [getTransferSolInstruction({ source: signer, destination: to, amount: lamports })]
  } else {
    const mint = address(input.mint)
    const [mintAcc] = await accounts([input.mint])
    const parsed = mintAcc && !Array.isArray(mintAcc.data) ? mintAcc.data.parsed : undefined
    if (!mintAcc || parsed?.type !== 'mint') throw new BadRequest('That token could not be found on Solana.')
    const tokenProgram = mintAcc.owner === TOKEN_2022 ? TOKEN_2022 : TOKEN_PROGRAM_ADDRESS
    const decimals = Number(parsed.info.decimals)
    const ext = new Map((parsed.info.extensions ?? []).map((e) => [e.extension, e.state ?? {}]))
    if (ext.get('transferHook')?.programId)
      throw new BadRequest('This token’s issuer runs a check on every transfer. Send it from your wallet app instead.')
    if (ext.get('pausableConfig')?.paused) throw new BadRequest('The issuer has paused transfers of this token right now.')
    const fee = ext.get('transferFeeConfig') as { newerTransferFee?: { transferFeeBasisPoints?: number } } | undefined
    if (fee?.newerTransferFee?.transferFeeBasisPoints)
      notes.push(`This token takes a ${(fee.newerTransferFee.transferFeeBasisPoints / 100).toFixed(2)}% fee on every transfer, so the recipient gets a little less.`)
    if (ext.has('defaultAccountState') && ext.get('defaultAccountState')!.accountState === 'frozen')
      notes.push('The issuer must approve the recipient before they can use this token.')

    const units = toBaseUnits(input.amount, decimals)
    const [[source], [destination], meta] = await Promise.all([
      findAssociatedTokenPda({ owner: wallet, mint, tokenProgram }),
      findAssociatedTokenPda({ owner: to, mint, tokenProgram }),
      tokensMeta([input.mint]).catch(() => new Map()),
    ])
    symbol = meta.get(input.mint)?.symbol ?? 'token'
    const [sourceAcc, destAcc] = await accounts([source, destination])
    const held = BigInt(
      (sourceAcc && !Array.isArray(sourceAcc.data) ? (sourceAcc.data.parsed?.info.tokenAmount as { amount?: string } | undefined)?.amount : undefined) ?? '0',
    )
    if (units > held) throw new BadRequest(`You hold less ${symbol} than that.`)
    createsAccount = !destAcc
    instructions = [
      ...(createsAccount
        ? [getCreateAssociatedTokenIdempotentInstruction({ payer: signer, ata: destination, owner: to, mint, tokenProgram })]
        : []),
      getTransferCheckedInstruction({ source, mint, destination, authority: signer, amount: units, decimals }, { programAddress: tokenProgram }),
    ]
  }

  const rpc = createSolanaRpc(env.solana.mainnetRpcUrl)
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(wallet, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions([...computeBudget(), ...instructions], m),
  )
  return {
    transaction: getBase64EncodedWireTransaction(compileTransaction(message)),
    summary: {
      symbol,
      amount: input.amount,
      to: input.to,
      networkFeeSol: (BASE_FEE_LAMPORTS + priorityFeeLamports) / LAMPORTS_PER_SOL,
      createsAccount,
      accountDepositSol: createsAccount ? TOKEN_ACCOUNT_RENT_LAMPORTS / LAMPORTS_PER_SOL : 0,
      notes,
    },
    attribution: ATTRIBUTION,
  }
}
