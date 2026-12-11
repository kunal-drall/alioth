// CSV export of a wallet's trades: real swaps on Solana (CoinGecko wallet trades, USD prices at the time of each
// trade) or practice trades (Alioth memos on devnet). Opens in any spreadsheet or tax tool.
import { cg } from './coingecko.js'
import { strategyWallets } from './autopilot.js'
import { n, NET, networkOf, tokensMeta } from './market.js'
import { history } from './practice.js'

interface WalletTrade {
  attributes: {
    pool_dex: string | null
    block_timestamp: string
    tx_hash: string
    kind: string
    from_token_address: string
    to_token_address: string
    from_token_amount: string
    to_token_amount: string
    price_from_in_usd: string | null
    price_to_in_usd: string | null
    volume_in_usd: string | null
  }
}

/** Quote a CSV cell, and stop spreadsheets from running cells that start like a formula (token symbols are untrusted). */
export function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  let s = String(value)
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCsv = (header: string[], rows: (string | number | null | undefined)[][]) =>
  [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'

const MAX_PAGES = 5 // 500 most recent trades

export async function realTradesCsv(wallet: string) {
  const trades: WalletTrade[] = []
  let cursor: string | undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await cg<{ data: WalletTrade[]; meta?: { next_cursor?: string | null } }>(
      `/onchain/networks/${NET}/wallets/${wallet}/trades`,
      cursor ? { cursor } : {},
      60_000,
    )
    trades.push(...res.data)
    cursor = res.meta?.next_cursor ?? undefined
    if (!cursor) break
  }
  const mints = [...new Set(trades.flatMap((t) => [t.attributes.from_token_address, t.attributes.to_token_address]))]
  const symbols = new Map<string, string>()
  for (let i = 0; i < mints.length && i < 150; i += 30) {
    const meta = await tokensMeta(mints.slice(i, i + 30)).catch(() => new Map<string, { symbol: string }>())
    for (const [mint, m] of meta) symbols.set(mint, m.symbol)
  }
  const sym = (mint: string) => symbols.get(mint) ?? mint
  const rows = trades.map(({ attributes: a }) => [
    a.block_timestamp,
    sym(a.from_token_address),
    a.from_token_amount,
    n(a.price_from_in_usd),
    sym(a.to_token_address),
    a.to_token_amount,
    n(a.price_to_in_usd),
    n(a.volume_in_usd),
    a.pool_dex,
    a.from_token_address,
    a.to_token_address,
    a.tx_hash,
  ])
  return toCsv(
    [
      'Time (UTC)',
      'Sold',
      'Sold amount',
      'Sold price (USD)',
      'Bought',
      'Bought amount',
      'Bought price (USD)',
      'Value (USD)',
      'Exchange',
      'Sold token address',
      'Bought token address',
      'Transaction',
    ],
    rows,
  )
}

export async function practiceTradesCsv(wallet: string) {
  const [trades, funds] = await Promise.all([history(wallet), strategyWallets()])
  return toCsv(
    ['Time (UTC)', 'Side', 'Token', 'Quantity', 'Price (USD)', 'Value (USD)', 'Network', 'Token address', 'Devnet transaction'],
    trades.map((t) => [
      t.blockTime ? new Date(t.blockTime * 1000).toISOString() : null,
      t.side,
      t.symbol,
      t.quantity,
      t.priceUsd,
      Number((t.quantity * t.priceUsd).toFixed(2)),
      funds.has(t.mint) ? 'Autopilot' : networkOf(t.mint) === 'base' ? 'Base' : 'Solana',
      t.mint,
      t.signature,
    ]),
  )
}
