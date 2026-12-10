import { useQuery } from '@tanstack/react-query'

import {
  api,
  type ChartData,
  type ChartRange,
  type Perks,
  type CheckResult,
  type PracticePortfolio,
  type ScreenerList,
  type ScreenerResult,
  type StockDetail,
  type StockList,
  type TokenDetail,
  type TokenList,
  type WalletPortfolio,
} from '@/features/alioth/api'

export const useTrending = () =>
  useQuery({
    queryKey: ['trending'],
    queryFn: () => api<TokenList>('/v1/discover/trending?duration=6h'),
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
