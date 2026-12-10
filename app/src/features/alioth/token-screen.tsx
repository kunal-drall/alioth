import Ionicons from '@expo/vector-icons/Ionicons'
import { Stack, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { Skeleton } from 'heroui-native/skeleton'
import { useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'

import type { ChartRange, CheckResult } from '@/features/alioth/api'
import { price, shortAddress, usd } from '@/features/alioth/format'
import { useChart, useCheck, useToken } from '@/features/alioth/queries'
import {
  ChangeText,
  CoinGeckoAttribution,
  ErrorState,
  FindingRow,
  Pill,
  SectionTitle,
  Stat,
  TokenAvatar,
} from '@/features/alioth/ui/common'
import { PriceChart } from '@/features/alioth/ui/price-chart'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const RANGES: { id: ChartRange; label: string }[] = [
  { id: '1d', label: '1D' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '1y', label: '1Y' },
]

const VERDICT: Record<CheckResult['verdict'], { label: string; color: 'success' | 'warning' | 'danger' }> = {
  'looks-standard': { label: 'Looks standard', color: 'success' },
  'be-careful': { label: 'Be careful', color: 'warning' },
  'high-risk': { label: 'High risk', color: 'danger' },
}

export function TokenScreen({ address }: { address: string }) {
  const router = useRouter()
  const [range, setRange] = useState<ChartRange>('7d')
  const token = useToken(address)
  const check = useCheck(address)
  const chart = useChart(address, range)
  const [showAll, setShowAll] = useState(false)

  const t = token.data?.token
  const trade = (side: 'buy' | 'sell') => router.push({ pathname: '/trade/[address]', params: { address, side } })

  if (token.isError) {
    return (
      <ShellUiPage>
        <ErrorState error={token.error} onRetry={() => void token.refetch()} />
      </ShellUiPage>
    )
  }

  const findings = check.data?.findings ?? []
  const visible = showAll ? findings : findings.slice(0, 5)

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: t?.symbol ?? 'Token' }} />

      <View className="flex-row items-center gap-3">
        {t ? (
          <TokenAvatar size={44} symbol={t.symbol} uri={t.image} />
        ) : (
          <Skeleton className="h-11 w-11 rounded-full" />
        )}
        <View className="flex-1">
          <Text className="text-xl font-bold text-neutral-900 dark:text-neutral-50" numberOfLines={1}>
            {t?.name ?? ' '}
          </Text>
          <Pressable onPress={() => void Linking.openURL(`https://solscan.io/token/${address}`)}>
            <Text className="text-xs text-neutral-500">
              {t?.symbol ?? ''} · {shortAddress(address)} <Ionicons name="open-outline" size={11} />
            </Text>
          </Pressable>
        </View>
      </View>

      <View className="gap-1">
        <Text className="text-4xl font-bold text-neutral-900 dark:text-neutral-50">{price(t?.priceUsd)}</Text>
        <View className="flex-row items-center gap-2">
          <ChangeText value={t?.change24hPct} />
          <Text className="text-sm text-neutral-500">24h</Text>
        </View>
      </View>

      <View className="gap-3">
        {chart.isPending ? (
          <Skeleton className="h-40 w-full rounded-2xl" />
        ) : chart.data ? (
          <PriceChart points={chart.data.points} />
        ) : null}
        <View className="flex-row gap-2">
          {RANGES.map((r) => (
            <Pill active={range === r.id} key={r.id} label={r.label} onPress={() => setRange(r.id)} />
          ))}
        </View>
      </View>

      <View className="flex-row flex-wrap gap-2">
        <Stat label="Liquidity" value={usd(t?.liquidityUsd, { compact: true })} />
        <Stat label="Volume 24h" value={usd(t?.volume24hUsd, { compact: true })} />
        <Stat
          label={t?.marketCapUsd ? 'Market cap' : 'Fully diluted value'}
          value={usd(t?.marketCapUsd ?? t?.fdvUsd, { compact: true })}
        />
        <Stat
          label="Holders"
          value={token.data?.about?.holderCount ? token.data.about.holderCount.toLocaleString('en-US') : '—'}
        />
      </View>

      <Card className="gap-2 p-4">
        <View className="flex-row items-center justify-between">
          <Card.Title className="text-lg font-bold">Before you buy</Card.Title>
          {check.data ? (
            <Chip color={VERDICT[check.data.verdict].color} size="sm" variant="soft">
              {VERDICT[check.data.verdict].label}
            </Chip>
          ) : null}
        </View>
        {check.isPending ? (
          <View className="gap-2">
            <Skeleton className="h-5 w-3/4 rounded-md" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </View>
        ) : check.isError ? (
          <Text className="text-sm text-neutral-500">The check could not run right now. Try again in a moment.</Text>
        ) : (
          <>
            <Text className="text-base text-neutral-700 dark:text-neutral-200">{check.data.headline}</Text>
            <View>
              {visible.map((f) => (
                <FindingRow detail={f.detail} key={f.id} level={f.level} title={f.title} />
              ))}
            </View>
            {findings.length > 5 ? (
              <Pressable onPress={() => setShowAll((s) => !s)}>
                <Text className="font-medium text-blue-500">
                  {showAll ? 'Show less' : `Show all ${findings.length} checks`}
                </Text>
              </Pressable>
            ) : null}
            <Text className="text-xs text-neutral-500">Facts from CoinGecko onchain data, not advice.</Text>
          </>
        )}
      </Card>

      <View className="flex-row gap-3">
        <Button className="flex-1" isDisabled={!t} onPress={() => trade('buy')} size="lg">
          Buy
        </Button>
        <Button className="flex-1" isDisabled={!t} onPress={() => trade('sell')} size="lg" variant="outline">
          Sell
        </Button>
      </View>

      {token.data?.about?.verified && token.data.about.description ? (
        <View className="gap-2">
          <SectionTitle>About</SectionTitle>
          <Text className="leading-5 text-neutral-600 dark:text-neutral-300" numberOfLines={6}>
            {token.data.about.description}
          </Text>
          {token.data.about.websites[0] ? (
            <Pressable onPress={() => void Linking.openURL(token.data.about!.websites[0]!)}>
              <Text className="text-blue-500">{token.data.about.websites[0]}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
