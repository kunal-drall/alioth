import { useRouter } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { cn } from 'heroui-native/utils'
import { useState } from 'react'
import { RefreshControl, Text, View } from 'react-native'

import { amount, price, timeAgo, usd } from '@/features/alioth/format'
import { usePracticePortfolio, useWalletPortfolio } from '@/features/alioth/queries'
import {
  ChangeText,
  CoinGeckoAttribution,
  EmptyState,
  ErrorState,
  LoadingRows,
  SectionTitle,
  TokenAvatar,
} from '@/features/alioth/ui/common'
import { Button, Card, PageTitle, PressableScale, Segmented, Sparkle } from '@/features/alioth/ui/kit'
import { PALETTE } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

type Tab = 'practice' | 'wallet'

const TABS = [
  { value: 'practice' as const, label: 'Practice', icon: 'school-outline' as const },
  { value: 'wallet' as const, label: 'My wallet', icon: 'wallet-outline' as const },
]

export function PortfolioScreen() {
  const wallet = useMobileWallet()
  const [tab, setTab] = useState<Tab>('practice')
  const address = wallet.account?.address
  const practice = usePracticePortfolio(tab === 'practice' ? address : undefined)
  const real = useWalletPortfolio(tab === 'wallet' ? address : undefined)
  const active = tab === 'practice' ? practice : real

  return (
    <ShellUiPage
      refreshControl={
        <RefreshControl
          colors={[PALETTE.sky]}
          onRefresh={() => void active.refetch()}
          progressBackgroundColor={PALETTE.star}
          refreshing={active.isRefetching}
          tintColor={PALETTE.star}
        />
      }
    >
      <PageTitle subtitle="Practice and real, kept apart" title="Portfolio" />
      <Segmented onChange={setTab} options={TABS} value={tab} />

      {!address ? (
        <EmptyState
          action={<WalletUiConnectButton connect={wallet.connect} size="md" />}
          detail="Connect your wallet to see your practice trades, and your real holdings with profit and loss."
          icon="wallet-outline"
          title="Connect to see your portfolio"
        />
      ) : tab === 'practice' ? (
        <PracticeView query={practice} />
      ) : (
        <WalletView query={real} />
      )}
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

function Total({
  label,
  value,
  pnl,
  pnlLabel,
}: {
  label: string
  value: number | null
  pnl: number | null
  pnlLabel: string
}) {
  return (
    <Card className="gap-1 pb-6" tone="star">
      <View className="flex-row items-center gap-2">
        <Sparkle color={PALETTE.sky} size={14} />
        <Text className="font-body-bold text-sm text-sky">{label}</Text>
      </View>
      <Text
        adjustsFontSizeToFit
        className="font-display text-[48px] leading-[54px] text-sky"
        numberOfLines={1}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {usd(value)}
      </Text>
      <View
        className={cn(
          'mt-1 self-start rounded-full px-3 py-1',
          pnl === null ? 'bg-sky/10' : pnl >= 0 ? 'bg-mint' : 'bg-ember',
        )}
      >
        <Text className="font-body-extrabold text-sm text-sky" style={{ fontVariant: ['tabular-nums'] }}>
          {usd(pnl, { sign: true })} {pnlLabel}
        </Text>
      </View>
    </Card>
  )
}

function AssetRow({
  symbol,
  detail,
  value,
  change,
  onPress,
}: {
  symbol: string
  detail: string
  value: string
  change: React.ReactNode
  onPress?: () => void
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-3xl bg-surface px-3.5 py-3"
      disabled={!onPress}
      onPress={onPress}
      pressedScale={0.98}
    >
      <TokenAvatar symbol={symbol} uri={null} />
      <View className="flex-1 gap-0.5">
        <Text className="font-body-extrabold text-base text-foreground">{symbol}</Text>
        <Text className="font-body text-xs text-muted" numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <View className="items-end gap-0.5">
        <Text className="font-body-extrabold text-base text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
        {change}
      </View>
    </PressableScale>
  )
}

function Signed({ value }: { value: number | null }) {
  return (
    <Text
      className={cn(
        'font-body-bold text-xs',
        value === null ? 'text-muted' : value >= 0 ? 'text-success' : 'text-danger',
      )}
      style={{ fontVariant: ['tabular-nums'] }}
    >
      {usd(value, { sign: true })}
    </Text>
  )
}

function PracticeView({ query }: { query: ReturnType<typeof usePracticePortfolio> }) {
  const router = useRouter()
  if (query.isPending) return <LoadingRows rows={4} />
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  const d = query.data
  const open = d.positions.filter((p) => p.quantity > 1e-12)
  if (d.trades.length === 0) {
    return (
      <EmptyState
        action={<Button label="Find a token" onPress={() => router.navigate('/')} size="md" />}
        detail="Pick any token on Discover and tap Buy. Practice trades use live CoinGecko prices on devnet, and Alioth pays the fee."
        icon="school-outline"
        title="No practice trades yet"
      />
    )
  }
  return (
    <View className="gap-6">
      <Total
        label="Practice portfolio"
        pnl={d.totals.unrealizedUsd + d.totals.realizedUsd}
        pnlLabel="total profit and loss"
        value={d.totals.valueUsd}
      />
      <View className="gap-3">
        <SectionTitle>Positions</SectionTitle>
        {open.length === 0 ? <Text className="font-body text-muted">All positions are closed.</Text> : null}
        <View className="gap-2">
          {open.map((p) => (
            <AssetRow
              change={<Signed value={p.unrealizedUsd} />}
              detail={`${amount(p.quantity)} at ${price(p.avgCostUsd)} average`}
              key={p.mint}
              onPress={() => router.push({ pathname: '/token/[address]', params: { address: p.mint } })}
              symbol={p.symbol}
              value={usd(p.valueUsd)}
            />
          ))}
        </View>
      </View>
      <View className="gap-3">
        <SectionTitle>Recent practice trades</SectionTitle>
        <Card className="gap-0 py-2" tone="surface">
          {d.trades.slice(0, 10).map((t) => (
            <View className="flex-row items-center justify-between gap-3 py-2.5" key={t.signature}>
              <View className="flex-1 gap-0.5">
                <Text className="font-body-bold text-sm text-foreground">
                  {t.side === 'buy' ? 'Bought' : 'Sold'} {amount(t.quantity)} {t.symbol}
                </Text>
                <Text className="font-body text-xs text-muted">{timeAgo(t.blockTime)}</Text>
              </View>
              <Text className="font-body-semibold text-sm text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
                {price(t.priceUsd)}
              </Text>
            </View>
          ))}
        </Card>
      </View>
    </View>
  )
}

function WalletView({ query }: { query: ReturnType<typeof useWalletPortfolio> }) {
  const router = useRouter()
  if (query.isPending) return <LoadingRows rows={5} />
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  const d = query.data
  const visible = d.holdings.filter((h) => (h.valueUsd ?? 0) >= 0.01)
  return (
    <View className="gap-6">
      <Total label="Wallet value on Solana" pnl={d.unrealizedPnlUsd} pnlLabel="unrealized" value={d.totalValueUsd} />

      {d.movers.length > 0 ? (
        <View className="gap-3">
          <SectionTitle>What moved it today</SectionTitle>
          <Card className="gap-0 py-2" tone="surface">
            {d.movers.map((m) => (
              <View className="flex-row items-center justify-between py-2.5" key={m.address}>
                <Text className="font-body-bold text-foreground">{m.symbol}</Text>
                <Text
                  className={cn('font-body-bold', m.changeUsd >= 0 ? 'text-success' : 'text-danger')}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {usd(m.changeUsd, { sign: true })} ({m.changePct >= 0 ? '+' : ''}
                  {m.changePct.toFixed(1)}%)
                </Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <View className="gap-3">
        <SectionTitle>Holdings</SectionTitle>
        {visible.length === 0 ? (
          <Text className="font-body text-muted">No priced tokens in this wallet yet.</Text>
        ) : null}
        <View className="gap-2">
          {visible.map((h) => (
            <AssetRow
              change={
                h.unrealizedPnlUsd !== null ? (
                  <Signed value={h.unrealizedPnlUsd} />
                ) : (
                  <ChangeText className="text-xs" value={h.change24hPct} />
                )
              }
              detail={`${amount(h.amount)} at ${price(h.priceUsd)}`}
              key={h.address}
              onPress={
                h.native
                  ? undefined
                  : () => router.push({ pathname: '/token/[address]', params: { address: h.address } })
              }
              symbol={h.symbol}
              value={usd(h.valueUsd)}
            />
          ))}
        </View>
      </View>
    </View>
  )
}
