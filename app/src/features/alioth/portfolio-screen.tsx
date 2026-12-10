import { useRouter } from 'expo-router'
import { Card } from 'heroui-native/card'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'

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
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

type Tab = 'practice' | 'wallet'

export function PortfolioScreen() {
  const wallet = useMobileWallet()
  const [tab, setTab] = useState<Tab>('practice')
  const address = wallet.account?.address
  const practice = usePracticePortfolio(tab === 'practice' ? address : undefined)
  const real = useWalletPortfolio(tab === 'wallet' ? address : undefined)
  const active = tab === 'practice' ? practice : real

  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-6 px-4 py-2"
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl onRefresh={() => void active.refetch()} refreshing={active.isRefetching} />}
    >
      <View className="flex-row gap-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-900">
        <Segment active={tab === 'practice'} label="Practice" onPress={() => setTab('practice')} />
        <Segment active={tab === 'wallet'} label="My wallet" onPress={() => setTab('wallet')} />
      </View>

      {!address ? (
        <View className="gap-4">
          <EmptyState
            detail="Connect your wallet to see your practice trades and your real holdings with profit and loss."
            icon="wallet-outline"
            title="Connect to see your portfolio"
          />
          <WalletUiConnectButton connect={wallet.connect} size="lg">
            Connect wallet
          </WalletUiConnectButton>
        </View>
      ) : tab === 'practice' ? (
        <PracticeView query={practice} />
      ) : (
        <WalletView query={real} />
      )}
      <CoinGeckoAttribution />
    </ScrollView>
  )
}

function Segment({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      className={`flex-1 items-center rounded-xl py-2.5 ${active ? 'bg-white dark:bg-neutral-800' : ''}`}
      onPress={onPress}
    >
      <Text className={`font-semibold ${active ? 'text-neutral-900 dark:text-neutral-50' : 'text-neutral-500'}`}>
        {label}
      </Text>
    </Pressable>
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
    <View className="gap-1">
      <Text className="text-sm text-neutral-500">{label}</Text>
      <Text className="text-4xl font-bold text-neutral-900 dark:text-neutral-50">{usd(value)}</Text>
      <Text
        className={`font-medium ${pnl === null ? 'text-neutral-500' : pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}
      >
        {usd(pnl, { sign: true })} {pnlLabel}
      </Text>
    </View>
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
        pnlLabel="total P&L"
        value={d.totals.valueUsd}
      />
      <View className="gap-1">
        <SectionTitle>Positions</SectionTitle>
        {open.length === 0 ? <Text className="text-neutral-500">All positions closed.</Text> : null}
        {open.map((p) => (
          <Pressable
            className="flex-row items-center gap-3 py-2.5"
            key={p.mint}
            onPress={() => router.push({ pathname: '/token/[address]', params: { address: p.mint } })}
          >
            <TokenAvatar symbol={p.symbol} uri={null} />
            <View className="flex-1">
              <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{p.symbol}</Text>
              <Text className="text-xs text-neutral-500">
                {amount(p.quantity)} · avg {price(p.avgCostUsd)}
              </Text>
            </View>
            <View className="items-end">
              <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{usd(p.valueUsd)}</Text>
              <Text
                className={`text-xs font-medium ${(p.unrealizedUsd ?? 0) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}
              >
                {usd(p.unrealizedUsd, { sign: true })}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
      <View className="gap-1">
        <SectionTitle>Recent practice trades</SectionTitle>
        {d.trades.slice(0, 10).map((t) => (
          <View className="flex-row justify-between py-1.5" key={t.signature}>
            <Text className="text-neutral-700 dark:text-neutral-200">
              {t.side === 'buy' ? 'Bought' : 'Sold'} {amount(t.quantity)} {t.symbol}
            </Text>
            <Text className="text-neutral-500">
              {price(t.priceUsd)} · {timeAgo(t.blockTime)}
            </Text>
          </View>
        ))}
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
      <Total
        label="Wallet value (Solana mainnet)"
        pnl={d.unrealizedPnlUsd}
        pnlLabel="unrealized P&L"
        value={d.totalValueUsd}
      />

      {d.movers.length > 0 ? (
        <Card className="gap-2 p-4">
          <Card.Title className="font-bold">What moved your portfolio today</Card.Title>
          {d.movers.map((m) => (
            <View className="flex-row justify-between" key={m.address}>
              <Text className="text-neutral-700 dark:text-neutral-200">{m.symbol}</Text>
              <Text className={m.changeUsd >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                {usd(m.changeUsd, { sign: true })} ({m.changePct >= 0 ? '+' : ''}
                {m.changePct.toFixed(1)}%)
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      <View className="gap-1">
        <SectionTitle>Holdings</SectionTitle>
        {visible.length === 0 ? <Text className="text-neutral-500">No priced tokens in this wallet yet.</Text> : null}
        {visible.map((h) => (
          <Pressable
            className="flex-row items-center gap-3 py-2.5"
            disabled={h.native}
            key={h.address}
            onPress={() => router.push({ pathname: '/token/[address]', params: { address: h.address } })}
          >
            <TokenAvatar symbol={h.symbol} uri={null} />
            <View className="flex-1">
              <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{h.symbol}</Text>
              <Text className="text-xs text-neutral-500">
                {amount(h.amount)} · {price(h.priceUsd)}
              </Text>
            </View>
            <View className="items-end">
              <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{usd(h.valueUsd)}</Text>
              {h.unrealizedPnlUsd !== null ? (
                <Text
                  className={`text-xs font-medium ${h.unrealizedPnlUsd >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}
                >
                  {usd(h.unrealizedPnlUsd, { sign: true })}
                </Text>
              ) : (
                <ChangeText className="text-xs" value={h.change24hPct} />
              )}
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  )
}
