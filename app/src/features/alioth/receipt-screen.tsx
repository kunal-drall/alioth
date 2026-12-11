import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { Skeleton } from 'heroui-native/skeleton'
import { Linking, Text, View } from 'react-native'
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated'

import type { ReceiptLine } from '@/features/alioth/api'
import { amount, pct, price, usd } from '@/features/alioth/format'
import { CoinGeckoAttribution, ErrorState } from '@/features/alioth/ui/common'
import { Button, Card, Divider, LineItem, Sparkle } from '@/features/alioth/ui/kit'
import { useReceipt } from '@/features/alioth/use-trade'
import { PALETTE } from '@/features/shell/data-access/use-theme'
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
    <View className="gap-3">
      <Button icon="pie-chart" label="See my portfolio" onPress={() => router.dismissTo('/portfolio')} />
      <Button label="Back to Discover" onPress={() => router.dismissTo('/')} variant="ghost" />
    </View>
  )
}

function ExplorerLink({ url, label }: { url: string; label: string }) {
  return <Button icon="open-outline" label={label} onPress={() => void Linking.openURL(url)} size="md" variant="soft" />
}

/** The one celebratory moment in the app: the result badge springs in once. */
function Header({ title, subtitle, state }: { title: string; subtitle: string; state: 'ok' | 'pending' | 'failed' }) {
  const bg = state === 'failed' ? PALETTE.ember : state === 'pending' ? PALETTE.lilac : PALETTE.mint
  const icon = state === 'failed' ? 'close' : state === 'pending' ? 'hourglass-outline' : 'checkmark'
  return (
    <View className="items-center gap-3 pt-6">
      <Animated.View
        className="h-24 w-24 items-center justify-center rounded-full"
        entering={ZoomIn.springify().damping(12)}
        style={{ backgroundColor: bg }}
      >
        <Ionicons color={PALETTE.sky} name={icon} size={48} />
        {state === 'ok' ? (
          <Animated.View entering={FadeIn.delay(250)} style={{ position: 'absolute', right: -6, top: -4 }}>
            <Sparkle color={PALETTE.star} size={28} />
          </Animated.View>
        ) : null}
      </Animated.View>
      <Text accessibilityRole="header" className="text-center font-display text-[28px] leading-8 text-foreground">
        {title}
      </Text>
      <Text className="px-4 text-center font-body leading-5 text-muted">{subtitle}</Text>
    </View>
  )
}

function PracticeReceipt(p: ReceiptParams) {
  const qty = Number(p.quantity)
  const px = Number(p.priceUsd)
  const verb = p.side === 'sell' ? 'You sold' : 'You bought'
  return (
    <ShellUiPage>
      <Header
        state="ok"
        subtitle={
          p.status === 'confirmed'
            ? 'Confirmed on Solana devnet.'
            : 'Sent to Solana devnet. It usually confirms in a few seconds.'
        }
        title={`Practice ${p.side === 'sell' ? 'sell' : 'buy'} done`}
      />
      <Card className="gap-1" tone="star">
        <Text className="font-body-bold text-sm text-sky">{verb}</Text>
        <Text className="font-display text-[34px] leading-[38px] text-sky" style={{ fontVariant: ['tabular-nums'] }}>
          {amount(qty)} {p.symbol ?? ''}
        </Text>
        <View className="my-2">
          <Divider ink />
        </View>
        <LineItem ink label="Price, from CoinGecko" value={price(px)} />
        <LineItem ink label="Amount" value={usd(Number(p.usdAmount))} />
        <LineItem ink label="Alioth fee" value="$0.00" />
        <LineItem ink label="Network fee" value="Paid by Alioth" />
      </Card>
      <Text className="px-1 font-body text-sm leading-5 text-muted">
        This was a paper trade, so no real tokens moved. It&apos;s stored as a memo you signed on devnet, and your
        practice portfolio is rebuilt from those memos.
      </Text>
      {p.explorerUrl ? <ExplorerLink label="View on Solana Explorer" url={p.explorerUrl} /> : null}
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
          state="pending"
          subtitle="Waiting for the network to confirm it. Then Alioth prices every line with CoinGecko."
          title="Swap sent"
        />
        <Skeleton className="h-56 w-full rounded-[28px] bg-surface" />
      </ShellUiPage>
    )
  }
  if (receipt.isError) {
    return (
      <ShellUiPage>
        <ErrorState error={receipt.error} onRetry={() => void receipt.refetch()} />
        <ExplorerLink label="View on Solscan" url={`https://solscan.io/tx/${p.signature}`} />
        <Done />
      </ShellUiPage>
    )
  }

  const r = receipt.data
  if (r.status === 'failed') {
    return (
      <ShellUiPage>
        <Header
          state="failed"
          subtitle="The swap didn't go through, so nothing was exchanged. Only the network fee was spent."
          title="Swap failed"
        />
        <ExplorerLink label="View on Solscan" url={r.explorerUrl} />
        <Done />
      </ShellUiPage>
    )
  }

  const c = r.costs
  const lines = (xs: ReceiptLine[]) => xs.map((x) => `${amount(x.amount)} ${x.symbol}`).join(' + ') || '—'
  return (
    <ShellUiPage>
      <Header state="ok" subtitle="Confirmed on Solana mainnet." title="Swap complete" />
      <Card className="gap-1" tone="mint">
        <Text className="font-body-bold text-sm text-sky">You received</Text>
        <Text className="font-display text-[30px] leading-[34px] text-sky" style={{ fontVariant: ['tabular-nums'] }}>
          {lines(r.received)}
        </Text>
        <View className="my-2">
          <Divider ink />
        </View>
        <LineItem ink label="You paid" value={lines(r.sent)} />
        {r.vsQuote ? <LineItem ink label="Compared with your quote" value={pct(r.vsQuote.differencePct)} /> : null}
      </Card>
      <Card className="gap-1" tone="surface">
        <LineItem
          label="Trading cost"
          value={`${usd(c.executionCostUsd)} (${pct(c.executionCostPct, { sign: false })})`}
        />
        <LineItem label={`Alioth fee, ${(c.aliothFeeBps / 100).toFixed(2)}%`} value={usd(c.aliothFeeUsd)} />
        <LineItem label="Network fee" value={usd(c.networkFeeUsd)} />
        {c.tokenAccountDepositUsd ? (
          <LineItem label="Account deposit, refundable" value={usd(c.tokenAccountDepositUsd)} />
        ) : null}
        <Divider />
        <LineItem label="Total cost" strong value={usd(c.totalUsd)} />
        <Text className="pt-2 font-body text-xs text-muted">Priced with the {r.priceSource}.</Text>
      </Card>
      <ExplorerLink label="View on Solscan" url={r.explorerUrl} />
      <Done />
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
