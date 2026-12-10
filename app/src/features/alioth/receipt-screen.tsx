import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Skeleton } from 'heroui-native/skeleton'
import { Linking, Text, View } from 'react-native'

import type { ReceiptLine } from '@/features/alioth/api'
import { amount, pct, price, usd } from '@/features/alioth/format'
import { CoinGeckoAttribution, ErrorState } from '@/features/alioth/ui/common'
import { useReceipt } from '@/features/alioth/use-trade'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export type ReceiptParams = {
  mode: 'practice' | 'real'
  signature: string
  // practice
  explorerUrl?: string
  side?: string
  symbol?: string
  quantity?: string
  priceUsd?: string
  usdAmount?: string
  status?: string
  // real
  quoteId?: string
  wallet?: string
}

export function ReceiptScreen(params: ReceiptParams) {
  return params.mode === 'practice' ? <PracticeReceipt {...params} /> : <RealReceipt {...params} />
}

function Done() {
  const router = useRouter()
  return (
    <View className="flex-row gap-3">
      <Button className="flex-1" onPress={() => router.dismissTo('/portfolio')} variant="primary">
        View portfolio
      </Button>
      <Button className="flex-1" onPress={() => router.dismissTo('/')} variant="outline">
        Discover
      </Button>
    </View>
  )
}

function Header({ title, subtitle, ok = true }: { title: string; subtitle: string; ok?: boolean }) {
  return (
    <View className="items-center gap-2 pt-4">
      <Ionicons color={ok ? '#10B981' : '#F43F5E'} name={ok ? 'checkmark-circle' : 'close-circle'} size={56} />
      <Text className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">{title}</Text>
      <Text className="text-center text-neutral-500">{subtitle}</Text>
    </View>
  )
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row justify-between gap-3 py-1">
      <Text
        className={
          strong ? 'font-semibold text-neutral-900 dark:text-neutral-50' : 'text-neutral-600 dark:text-neutral-300'
        }
      >
        {label}
      </Text>
      <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{value}</Text>
    </View>
  )
}

function PracticeReceipt(p: ReceiptParams) {
  const qty = Number(p.quantity)
  const px = Number(p.priceUsd)
  const verb = p.side === 'sell' ? 'Sold' : 'Bought'
  return (
    <ShellUiPage>
      <Header
        subtitle={
          p.status === 'confirmed'
            ? 'Confirmed on Solana devnet.'
            : 'Sent to Solana devnet. It usually confirms in a few seconds.'
        }
        title={`Practice ${p.side === 'sell' ? 'sell' : 'buy'} recorded`}
      />
      <Card className="gap-1 p-4">
        <Line label={verb} value={`${amount(qty)} ${p.symbol ?? ''}`} />
        <Line label="Price (CoinGecko)" value={price(px)} />
        <Line label="Amount" value={usd(Number(p.usdAmount))} />
        <Line label="Alioth fee" value="$0.00" />
        <Line label="Network fee" value="Paid by Alioth" />
      </Card>
      <Text className="text-sm text-neutral-500">
        This is a paper trade. It is stored as a memo you signed on devnet, and no real tokens moved. Your practice
        portfolio is rebuilt from these memos.
      </Text>
      {p.explorerUrl ? (
        <Button onPress={() => void Linking.openURL(p.explorerUrl!)} variant="ghost">
          View on Solana Explorer
        </Button>
      ) : null}
      <Done />
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

function RealReceipt(p: ReceiptParams) {
  const receipt = useReceipt(p.signature, p.wallet, p.quoteId)

  if (receipt.isPending) {
    return (
      <ShellUiPage>
        <Header
          subtitle="Waiting for the network to confirm, then pricing every line with CoinGecko."
          title="Swap sent"
        />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </ShellUiPage>
    )
  }
  if (receipt.isError) {
    return (
      <ShellUiPage>
        <ErrorState error={receipt.error} onRetry={() => void receipt.refetch()} />
        <Button onPress={() => void Linking.openURL(`https://solscan.io/tx/${p.signature}`)} variant="ghost">
          View on Solscan
        </Button>
        <Done />
      </ShellUiPage>
    )
  }

  const r = receipt.data
  if (r.status === 'failed') {
    return (
      <ShellUiPage>
        <Header
          ok={false}
          subtitle="The swap did not go through. Nothing was exchanged, only the network fee was spent."
          title="Swap failed"
        />
        <Button onPress={() => void Linking.openURL(r.explorerUrl)} variant="ghost">
          View on Solscan
        </Button>
        <Done />
      </ShellUiPage>
    )
  }

  const c = r.costs
  const lines = (xs: ReceiptLine[]) => xs.map((x) => `${amount(x.amount)} ${x.symbol}`).join(' + ') || '—'
  return (
    <ShellUiPage>
      <Header subtitle="Confirmed on Solana mainnet." title="Swap complete" />
      <Card className="gap-1 p-4">
        <Line label="You paid" value={lines(r.sent)} />
        <Line label="You received" value={lines(r.received)} />
        {r.vsQuote ? <Line label="vs your quote" value={pct(r.vsQuote.differencePct)} /> : null}
        <View className="my-2 h-px bg-neutral-200 dark:bg-neutral-800" />
        <Line label="Trading cost" value={`${usd(c.executionCostUsd)} (${pct(c.executionCostPct, { sign: false })})`} />
        <Line label={`Alioth fee (${(c.aliothFeeBps / 100).toFixed(2)}%)`} value={usd(c.aliothFeeUsd)} />
        <Line label="Network fee" value={usd(c.networkFeeUsd)} />
        {c.tokenAccountDepositUsd ? (
          <Line label="Account deposit (refundable)" value={usd(c.tokenAccountDepositUsd)} />
        ) : null}
        <View className="my-2 h-px bg-neutral-200 dark:bg-neutral-800" />
        <Line label="Total cost" strong value={usd(c.totalUsd)} />
      </Card>
      <Text className="text-xs text-neutral-500">Priced with the {r.priceSource}.</Text>
      <Button onPress={() => void Linking.openURL(r.explorerUrl)} variant="ghost">
        View on Solscan
      </Button>
      <Done />
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
