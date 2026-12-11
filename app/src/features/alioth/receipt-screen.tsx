import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { Skeleton } from 'heroui-native/skeleton'
import { Linking, Text, View } from 'react-native'
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated'

import type { ReceiptLine } from '@/features/alioth/api'
import { amount, pct, price, usd } from '@/features/alioth/format'
import { CoinGeckoAttribution, ErrorState } from '@/features/alioth/ui/common'
import { Button, Card, Divider, Figure, LineItem, Sparkle } from '@/features/alioth/ui/kit'
import { useReceipt } from '@/features/alioth/use-trade'
import { useTheme } from '@/features/shell/data-access/use-theme'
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
      <Button icon="pie-chart-outline" label="See my portfolio" onPress={() => router.dismissTo('/portfolio')} />
      <Button label="Back to Discover" onPress={() => router.dismissTo('/')} variant="ghost" />
    </View>
  )
}

function ExplorerLink({ url, label }: { url: string; label: string }) {
  return (
    <Button icon="open-outline" label={label} onPress={() => void Linking.openURL(url)} size="md" variant="secondary" />
  )
}

/** The one celebratory moment in the app: the result ring settles in once, then the star appears. */
function Header({ title, subtitle, state }: { title: string; subtitle: string; state: 'ok' | 'pending' | 'failed' }) {
  const { colors } = useTheme()
  const color = state === 'failed' ? colors.down : state === 'pending' ? colors.muted : colors.up
  const icon = state === 'failed' ? 'close' : state === 'pending' ? 'hourglass-outline' : 'checkmark'
  return (
    <View className="items-center gap-3 pt-8">
      <Animated.View
        className="h-20 w-20 items-center justify-center rounded-full bg-surface"
        entering={ZoomIn.springify().damping(16).stiffness(180)}
        style={{ borderColor: `${color}66`, borderWidth: 1 }}
      >
        <Ionicons color={color} name={icon} size={34} />
        {state === 'ok' ? (
          <Animated.View
            entering={FadeIn.delay(320).duration(500)}
            style={{ position: 'absolute', right: -4, top: -2 }}
          >
            <Sparkle size={20} />
          </Animated.View>
        ) : null}
      </Animated.View>
      <Text
        accessibilityRole="header"
        className="pt-2 text-center font-display text-[36px] leading-10 text-foreground"
        style={{ letterSpacing: -0.4 }}
      >
        {title}
      </Text>
      <Text className="px-4 text-center font-body text-[15px] leading-[22px] text-muted">{subtitle}</Text>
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
      <Card className="gap-1 p-6" tone="glow">
        <Text className="font-body text-sm text-muted">{verb}</Text>
        <Figure size={40}>{`${amount(qty)} ${p.symbol ?? ''}`}</Figure>
        <Divider className="my-3" />
        <LineItem label="Price, from CoinGecko" value={price(px)} />
        <LineItem label="Amount" value={usd(Number(p.usdAmount))} />
        <LineItem label="Alioth fee" value="$0.00" />
        <LineItem label="Network fee" value="Paid by Alioth" />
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
        <Skeleton className="h-56 w-full rounded-3xl bg-surface" />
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
      <Card className="gap-1 p-6" tone="glow">
        <Text className="font-body text-sm text-muted">You received</Text>
        <Figure size={36}>{lines(r.received)}</Figure>
        <Divider className="my-3" />
        <LineItem label="You paid" value={lines(r.sent)} />
        {r.vsQuote ? <LineItem label="Compared with your quote" value={pct(r.vsQuote.differencePct)} /> : null}
      </Card>
      <Card className="gap-0 py-3" tone="surface">
        <LineItem
          label="Trading cost"
          value={`${usd(c.executionCostUsd)} (${pct(c.executionCostPct, { sign: false })})`}
        />
        <LineItem label={`Alioth fee, ${(c.aliothFeeBps / 100).toFixed(2)}%`} value={usd(c.aliothFeeUsd)} />
        <LineItem label="Network fee" value={usd(c.networkFeeUsd)} />
        {c.tokenAccountDepositUsd ? (
          <LineItem label="Account deposit, refundable" value={usd(c.tokenAccountDepositUsd)} />
        ) : null}
        <Divider className="my-1" />
        <LineItem label="Total cost" strong value={usd(c.totalUsd)} />
        <Text className="pt-2 font-body text-xs text-muted">Priced with the {r.priceSource}.</Text>
      </Card>
      <ExplorerLink label="View on Solscan" url={r.explorerUrl} />
      <Done />
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
