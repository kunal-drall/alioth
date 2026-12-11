// Pre-trade check for tokenized stocks: the price against the real share, US market hours, and what the
// issuer can do to holders' tokens.
import { cg } from './coingecko.js'
import { env } from './env.js'
import { n } from './market.js'
import { rpcCall } from './solana-rpc.js'

// ---------- Reference share price ----------

interface DerivativeTicker {
  market: string
  symbol: string
  rwa_id?: string | null
  index: number | null
  contract_type: string
  volume_24h: number | null
}

/**
 * The share price stock perpetual markets track. Each perp exchange publishes an index price for the stock;
 * the median across the venues CoinGecko lists is the reference. Off market hours it can lag the next open.
 */
export async function referencePrice(rwaId: string): Promise<{ priceUsd: number; venues: number } | null> {
  const rows = await cg<DerivativeTicker[]>('/derivatives', { rwa_ids: rwaId, contract_type: 'perpetual', per_page: 50 }, 60_000).catch(
    () => [] as DerivativeTicker[],
  )
  const indexes = rows
    .filter((r) => r.rwa_id === rwaId)
    .map((r) => n(r.index))
    .filter((x): x is number => x !== null && x > 0)
    .sort((a, b) => a - b)
  if (indexes.length === 0) return null
  const mid = Math.floor(indexes.length / 2)
  const median = indexes.length % 2 ? indexes[mid]! : (indexes[mid - 1]! + indexes[mid]!) / 2
  // Drop the figure if venues disagree by more than 5%: one of them is tracking something else.
  if (indexes[0]! < median * 0.95 || indexes[indexes.length - 1]! > median * 1.05) {
    const close = indexes.filter((x) => Math.abs(x / median - 1) <= 0.05)
    if (close.length < Math.max(2, indexes.length / 2)) return null
  }
  return { priceUsd: median, venues: indexes.length }
}

// ---------- US market hours (NYSE / Nasdaq regular session) ----------

// Full-day closures and 1 pm early closes, as published by NYSE for 2026 and 2027.
const HOLIDAYS = new Set([
  '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24',
])
const EARLY_CLOSE = new Set(['2026-11-27', '2026-12-24', '2027-11-26'])

function newYorkParts(at: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute), weekday: parts.weekday as string }
}

export interface MarketStatus {
  open: boolean
  /** Plain words for the app, e.g. "US market open until 4:00 pm New York time". */
  label: string
}

export function usMarketStatus(at = new Date()): MarketStatus {
  const { date, minutes, weekday } = newYorkParts(at)
  const weekend = weekday === 'Sat' || weekday === 'Sun'
  const closeAt = EARLY_CLOSE.has(date) ? 13 * 60 : 16 * 60
  if (weekend) return { open: false, label: 'US market closed for the weekend. Opens Monday 9:30 am New York time.' }
  if (HOLIDAYS.has(date)) return { open: false, label: 'US market closed for a holiday today.' }
  if (minutes < 9 * 60 + 30) return { open: false, label: 'US market opens today at 9:30 am New York time.' }
  if (minutes >= closeAt) return { open: false, label: 'US market closed for the day. Opens next trading day at 9:30 am New York time.' }
  return { open: true, label: `US market open until ${closeAt === 13 * 60 ? '1:00' : '4:00'} pm New York time.` }
}

// ---------- Issuer powers, read from the mint account ----------

export interface IssuerPower {
  level: 'warn' | 'info'
  title: string
  detail: string
}

interface ParsedMint {
  program: string
  parsed?: {
    type: string
    info: {
      mintAuthority: string | null
      freezeAuthority: string | null
      extensions?: { extension: string; state?: Record<string, unknown> }[]
    }
  }
}

/** Plain-words list of what each mint lets its issuer do, read from mainnet. Missing mints map to null. */
export async function issuerPowers(mints: string[]): Promise<Map<string, IssuerPower[] | null>> {
  const out = new Map<string, IssuerPower[] | null>()
  if (mints.length === 0) return out
  const res = await rpcCall<{ value: ({ data: ParsedMint } | null)[] }>(env.solana.mainnetRpcUrl, 'getMultipleAccounts', [
    mints.slice(0, 100),
    { encoding: 'jsonParsed' },
  ]).catch(() => null)
  mints.forEach((mint, i) => {
    const acc = res?.value[i]
    const info = acc?.data.parsed?.type === 'mint' ? acc.data.parsed.info : null
    if (!info) return out.set(mint, null)
    const powers: IssuerPower[] = []
    const ext = new Map((info.extensions ?? []).map((e) => [e.extension, e.state ?? {}]))
    if (ext.has('permanentDelegate') && ext.get('permanentDelegate')!.delegate)
      powers.push({ level: 'warn', title: 'The issuer can move or burn tokens in any wallet', detail: 'This token has a permanent delegate. Issuers use it for court orders and recalls, and it works without your signature.' })
    if (info.freezeAuthority)
      powers.push({ level: 'warn', title: 'The issuer can freeze your tokens', detail: 'A frozen token cannot be sold or sent until the issuer unfreezes it.' })
    if (ext.has('pausableConfig'))
      powers.push({ level: 'warn', title: 'The issuer can pause all transfers', detail: ext.get('pausableConfig')!.paused ? 'Transfers are paused right now.' : 'Transfers are not paused right now.' })
    if (ext.has('defaultAccountState') && ext.get('defaultAccountState')!.accountState === 'frozen')
      powers.push({ level: 'warn', title: 'New holders start frozen', detail: 'The issuer must approve a wallet before it can move this token.' })
    if (ext.has('transferHook') && ext.get('transferHook')!.programId)
      powers.push({ level: 'info', title: 'Every transfer runs the issuer’s program', detail: 'That program can block a transfer, for example to enforce eligibility rules.' })
    const fee = ext.get('transferFeeConfig') as { newerTransferFee?: { transferFeeBasisPoints?: number } } | undefined
    if (fee?.newerTransferFee?.transferFeeBasisPoints)
      powers.push({ level: 'warn', title: `Transfers pay a ${(fee.newerTransferFee.transferFeeBasisPoints / 100).toFixed(2)}% fee`, detail: 'The fee is taken by the token itself on every move.' })
    if (ext.has('scaledUiAmountConfig'))
      powers.push({ level: 'info', title: 'Balances adjust for dividends and splits', detail: 'The issuer can change how many shares one token represents. Your wallet may show a different amount than you bought.' })
    if (info.mintAuthority)
      powers.push({ level: 'info', title: 'The issuer can create new tokens', detail: 'Normal for tokenized stocks: new tokens are minted when someone buys shares through the issuer.' })
    out.set(mint, powers)
  })
  return out
}

/** Always true for tokenized stocks, so it is stated once rather than per token. */
export const SHAREHOLDER_RIGHTS_NOTE =
  'Tokenized stocks track a share’s price. They don’t give you shareholder rights such as voting, and they are a claim on the issuer, not the company.'
