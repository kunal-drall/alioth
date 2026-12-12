import {
  getBase58Decoder,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getTransactionDecoder,
  type Transaction,
} from '@solana/kit'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import {
  api,
  ApiError,
  type PracticeOrder,
  type PracticeSubmitResult,
  type Quote,
  type Receipt,
  type SwapTx,
  type TransferPlan,
} from '@/features/alioth/api'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'

const decodeTransaction = (base64: string): Transaction =>
  getTransactionDecoder().decode(getBase64Encoder().encode(base64))

/**
 * Practice trade on devnet: the server builds a memo transaction with Alioth as fee payer,
 * the wallet signs it over Mobile Wallet Adapter, and the server verifies, co-signs and sends it.
 */
/** Waits between attempts to send a signed practice order when the connection fails: about 23 seconds in all. */
const SUBMIT_RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 8_000, null] as const

export function usePracticeTrade() {
  const wallet = useMobileWallet()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { mint: string; side: 'buy' | 'sell'; usdAmount: number }) => {
      if (!wallet.account) throw new Error('Connect a wallet first.')
      const order = await api<PracticeOrder>('/v1/practice/orders', {
        method: 'POST',
        body: { wallet: wallet.account.address, ...input },
      })
      const signed = await wallet.signTransactions(decodeTransaction(order.transaction))
      const body = { transaction: getBase64EncodedWireTransaction(signed) }
      // Coming back from the wallet app, the connection can take a few seconds to return. Sending
      // the same signed order again is safe: the server returns the first result. The retries
      // stop well inside the two minutes the server keeps the order.
      for (const wait of SUBMIT_RETRY_DELAYS_MS) {
        try {
          const result = await api<PracticeSubmitResult>(`/v1/practice/orders/${order.orderId}/submit`, { method: 'POST', body })
          return { order, result }
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 0 || wait === null) throw error
          await new Promise((r) => setTimeout(r, wait))
        }
      }
      throw new Error('unreachable')
    },
    onSuccess: ({ result }) => {
      // The trade counts toward today's practice limit (perks) and this week's league.
      for (const key of ['practice', 'perks', 'league']) void queryClient.invalidateQueries({ queryKey: [key] })
      // Not confirmed yet: the portfolio is rebuilt from confirmed trades, so look again once it settles.
      if (result.status === 'submitted') setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['practice'] }), 5_000)
    },
  })
}

export interface QuoteParams {
  inputMint: string
  outputMint: string
  amount: bigint
  wallet: string | undefined
}

/** Live quote with every cost itemized. Refreshes every 20 seconds while the screen is open. */
export function useQuote(params: QuoteParams | null) {
  return useQuery({
    enabled: Boolean(params && params.amount > 0n),
    queryKey: ['quote', params?.inputMint, params?.outputMint, params?.amount.toString(), params?.wallet],
    queryFn: () => {
      const p = params!
      const qs = new URLSearchParams({
        inputMint: p.inputMint,
        outputMint: p.outputMint,
        amount: p.amount.toString(),
        slippageBps: '50',
        ...(p.wallet ? { wallet: p.wallet } : {}),
      })
      return api<Quote>(`/v1/quote?${qs.toString()}`)
    },
    refetchInterval: 20_000,
    staleTime: 15_000,
  })
}

/** Real swap on mainnet: the wallet signs and submits the Jupiter transaction built from our quote. */
export function useRealSwap() {
  const wallet = useMobileWallet()
  const { client } = useAppCluster()
  return useMutation({
    mutationFn: async (quoteId: string) => {
      if (!wallet.account) throw new Error('Connect a wallet first.')
      const swap = await api<SwapTx>('/v1/swap', { method: 'POST', body: { quoteId, wallet: wallet.account.address } })
      const {
        context: { slot },
      } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
      const signatureBytes = await wallet.signAndSendTransactions(decodeTransaction(swap.transaction), slot)
      return { signature: getBase58Decoder().decode(signatureBytes), quoteId, wallet: wallet.account.address }
    },
  })
}

/** Polls until the swap is confirmed and the receipt can be priced. */
export function useReceipt(signature: string | undefined, wallet: string | undefined, quoteId: string | undefined) {
  const queryClient = useQueryClient()
  return useQuery({
    enabled: Boolean(signature && wallet),
    queryKey: ['receipt', signature],
    queryFn: async () => {
      const receipt = await api<Receipt>(`/v1/receipts/${signature}?wallet=${wallet}${quoteId ? `&quoteId=${quoteId}` : ''}`)
      // The receipt exists once the swap is confirmed: wallet balances have changed.
      void queryClient.invalidateQueries({ queryKey: ['portfolio'] })
      return receipt
    },
    retry: (count) => count < 20,
    retryDelay: 2_000,
    staleTime: Infinity,
  })
}

/**
 * Send on mainnet: the server builds the transfer and explains it; after the user reviews it,
 * the wallet signs and submits it. Alioth never holds the funds.
 */
export function useBuildTransfer() {
  const wallet = useMobileWallet()
  return useMutation({
    mutationFn: (input: { to: string; mint: string; amount: string }) => {
      if (!wallet.account) throw new Error('Connect a wallet first.')
      return api<TransferPlan>('/v1/transfers', { method: 'POST', body: { wallet: wallet.account.address, ...input } })
    },
  })
}

export function useSendTransfer() {
  const wallet = useMobileWallet()
  const { client } = useAppCluster()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (plan: TransferPlan) => {
      const {
        context: { slot },
      } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
      const signatureBytes = await wallet.signAndSendTransactions(decodeTransaction(plan.transaction), slot)
      return getBase58Decoder().decode(signatureBytes)
    },
    onSuccess: () => {
      // Balances change once the transfer confirms, usually within a few seconds.
      for (const delay of [0, 6_000]) setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['portfolio'] }), delay)
    },
  })
}
