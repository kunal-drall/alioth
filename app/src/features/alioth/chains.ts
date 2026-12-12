// The chains Discover covers, as the token screen needs them without a network request. The server's chain list
// (/v1/chains) adds logos and descriptions for Discover. Keep ids in step with server/src/chains.ts.

export type ChainId = 'solana' | 'base' | 'arbitrum' | 'robinhood' | 'hyperliquid' | 'eth' | 'bsc'
/** trade: real trades and practice. practice: practice trades only. view: check and follow prices. */
export type ChainMode = 'trade' | 'practice' | 'view'

interface ChainInfo {
  id: ChainId
  name: string
  mode: ChainMode
  /** Spot tokens trade on an order book: there is no pool liquidity. */
  orderBook: boolean
  explorer: { name: string; url: (address: string) => string }
}

const geckoTerminal = (network: string) => ({
  name: 'GeckoTerminal',
  url: (address: string) => `https://www.geckoterminal.com/${network}/tokens/${address}`,
})

export const CHAINS: Record<ChainId, ChainInfo> = {
  solana: {
    id: 'solana',
    name: 'Solana',
    mode: 'trade',
    orderBook: false,
    explorer: { name: 'Solscan', url: (a) => `https://solscan.io/token/${a}` },
  },
  base: {
    id: 'base',
    name: 'Base',
    mode: 'practice',
    orderBook: false,
    explorer: { name: 'Basescan', url: (a) => `https://basescan.org/token/${a}` },
  },
  arbitrum: {
    id: 'arbitrum',
    name: 'Arbitrum',
    mode: 'view',
    orderBook: false,
    explorer: { name: 'Arbiscan', url: (a) => `https://arbiscan.io/token/${a}` },
  },
  robinhood: {
    id: 'robinhood',
    name: 'Robinhood Chain',
    mode: 'view',
    orderBook: false,
    explorer: geckoTerminal('robinhood'),
  },
  hyperliquid: {
    id: 'hyperliquid',
    name: 'Hyperliquid',
    mode: 'view',
    orderBook: true,
    explorer: geckoTerminal('hyperliquid'),
  },
  eth: {
    id: 'eth',
    name: 'Ethereum',
    mode: 'view',
    orderBook: false,
    explorer: { name: 'Etherscan', url: (a) => `https://etherscan.io/token/${a}` },
  },
  bsc: {
    id: 'bsc',
    name: 'BNB Chain',
    mode: 'view',
    orderBook: false,
    explorer: { name: 'BscScan', url: (a) => `https://bscscan.com/token/${a}` },
  },
}

export const isChainId = (value: string | undefined): value is ChainId => Boolean(value && value in CHAINS)

/**
 * The chain a token is on. Links inside the app carry it; without one, a 0x address is Base and anything else a
 * Solana mint, the only two chains Alioth holds tokens on.
 */
export const chainOf = (address: string, network?: string): ChainInfo =>
  isChainId(network) ? CHAINS[network] : address.startsWith('0x') ? CHAINS.base : CHAINS.solana
