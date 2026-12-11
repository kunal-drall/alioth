import { useQuery } from '@tanstack/react-query'

import {
  api,
  type Attribution,
  type AutopilotDetail,
  type AutopilotStrategy,
  type ChartData,
  type ChartRange,
  type Perks,
  type CheckResult,
  type Movers,
  type ThemeDetail,
  type ThemeList,
  type TokenStory,
  type PracticePortfolio,
  type ScreenerList,
  type ScreenerResult,
  type StockDetail,
  type StockList,
  type TokenDetail,
  type TokenList,
  type WalletPortfolio,
  type League,
  type EarnOptions,
  type ServerHealth,
} from '@/features/alioth/api'

export const useTrending = (network: 'solana' | 'base' = 'solana') =>
  useQuery({
    queryKey: ['trending', network],
    queryFn: () => api<TokenList>(`/v1/discover/trending?duration=6h&network=${network}`),
    staleTime: 60_000,
  })

export const useScreeners = () =>
  useQuery({ queryKey: ['screeners'], queryFn: () => api<ScreenerList>('/v1/screeners'), staleTime: Infinity })

export const useScreener = (id: string | null) =>
  useQuery({
    enabled: Boolean(id),
    queryKey: ['screener', id],
    queryFn: () => api<ScreenerResult>(`/v1/screeners/${id}`),
    staleTime: 2 * 60_000,
  })

export const useToken = (address: string) =>
  useQuery({
    queryKey: ['token', address],
    queryFn: () => api<TokenDetail>(`/v1/tokens/${address}`),
    staleTime: 30_000,
  })

export const useCheck = (address: string) =>
  useQuery({
    queryKey: ['check', address],
    queryFn: () => api<CheckResult>(`/v1/tokens/${address}/check`),
    staleTime: 60_000,
  })

export const useChart = (address: string, range: ChartRange) =>
  useQuery({
    queryKey: ['chart', address, range],
    queryFn: () => api<ChartData>(`/v1/tokens/${address}/chart?range=${range}`),
    staleTime: 60_000,
  })

export const useWalletPortfolio = (address: string | undefined) =>
  useQuery({
    enabled: Boolean(address),
    queryKey: ['portfolio', address],
    queryFn: () => api<WalletPortfolio>(`/v1/wallets/${address}/portfolio`),
    staleTime: 60_000,
  })

export const usePracticePortfolio = (address: string | undefined) =>
  useQuery({
    enabled: Boolean(address),
    queryKey: ['practice', address],
    queryFn: () => api<PracticePortfolio>(`/v1/practice/${address}`),
    staleTime: 15_000,
  })

export const useStocks = () =>
  useQuery({ queryKey: ['stocks'], queryFn: () => api<StockList>('/v1/stocks'), staleTime: 5 * 60_000 })

export const useStock = (id: string) =>
  useQuery({ queryKey: ['stock', id], queryFn: () => api<StockDetail>(`/v1/stocks/${id}`), staleTime: 5 * 60_000 })

export const usePerks = (address: string | undefined) =>
  useQuery({
    enabled: Boolean(address),
    queryKey: ['perks', address],
    queryFn: () => api<Perks>(`/v1/perks/${address}`),
    staleTime: 60_000,
  })

export const useMovers = (window: '24h' | '7d' = '24h') =>
  useQuery({
    queryKey: ['movers', window],
    queryFn: () => api<Movers>(`/v1/discover/movers?window=${window}`),
    staleTime: 3 * 60_000,
  })

export const useThemes = () =>
  useQuery({ queryKey: ['themes'], queryFn: () => api<ThemeList>('/v1/themes'), staleTime: 10 * 60_000 })

export const useThemeDetail = (id: string) =>
  useQuery({ queryKey: ['theme', id], queryFn: () => api<ThemeDetail>(`/v1/themes/${id}`), staleTime: 5 * 60_000 })

export const useTokenStory = (address: string) =>
  useQuery({
    queryKey: ['story', address],
    queryFn: () => api<TokenStory>(`/v1/tokens/${address}/story`),
    staleTime: 10 * 60_000,
  })

/** This week's practice league, with the connected wallet's own place. */
/** Rule-based strategies that trade practice money by themselves. */
export const useAutopilot = () =>
  useQuery({
    queryKey: ['autopilot'],
    queryFn: () => api<{ strategies: AutopilotStrategy[]; attribution: Attribution }>('/v1/autopilot'),
    staleTime: 60_000,
  })

export const useAutopilotStrategy = (id: string) =>
  useQuery({
    queryKey: ['autopilot', id],
    queryFn: () => api<AutopilotDetail>(`/v1/autopilot/${id}`),
    staleTime: 60_000,
  })

export const useLeague = (wallet: string | undefined) =>
  useQuery({
    queryKey: ['league', wallet],
    queryFn: () => api<League>(`/v1/league${wallet ? `?wallet=${wallet}` : ''}`),
    staleTime: 60_000,
  })

/** Ways to earn on a holding, with yields measured from CoinGecko history. */
export const useEarn = () =>
  useQuery({
    queryKey: ['earn'],
    queryFn: () => api<EarnOptions>('/v1/earn'),
    staleTime: 30 * 60_000,
  })

/** What this server offers: fee level, and whether card purchases are set up. */
export const useServerHealth = () =>
  useQuery({
    queryKey: ['health'],
    queryFn: () => api<ServerHealth>('/health'),
    staleTime: 5 * 60_000,
  })
