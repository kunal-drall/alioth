import Ionicons from '@expo/vector-icons/Ionicons'
import { Stack, useRouter } from 'expo-router'
import { Skeleton } from 'heroui-native/skeleton'
import { useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { ChartRange, CheckResult } from '@/features/alioth/api'
import { changeTone, pct, price, shortAddress, usd } from '@/features/alioth/format'
import { useChart, useCheck, useToken } from '@/features/alioth/queries'
import {
  CoinGeckoAttribution,
  ErrorState,
  FindingRow,
  SectionTitle,
  Stat,
  TokenAvatar,
} from '@/features/alioth/ui/common'
import { Button, Card, DeltaBadge, Segmented, Sparkle } from '@/features/alioth/ui/kit'
import { PriceChart } from '@/features/alioth/ui/price-chart'
import { PALETTE, useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const RANGES: { value: ChartRange; label: string }[] = [
  { value: '1d', label: '1D' },
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '1y', label: '1Y' },
]

const VERDICT: Record<CheckResult['verdict'], { label: string; tone: 'mint' | 'star' | 'ember' }> = {
  'looks-standard': { label: 'Looks standard', tone: 'mint' },
  'be-careful': { label: 'Be careful', tone: 'star' },
  'high-risk': { label: 'High risk', tone: 'ember' },
}

export function TokenScreen({ address }: { address: string }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { tintColor, mutedColor } = useTheme()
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
  const verdict = check.data ? VERDICT[check.data.verdict] : null

  return (
    <View className="flex-1 bg-background">
      <ShellUiPage>
        <Stack.Screen options={{ title: t?.symbol ?? '' }} />

        <View className="flex-row items-center gap-3">
          {t ? (
            <TokenAvatar size={52} symbol={t.symbol} uri={t.image} />
          ) : (
            <Skeleton className="h-[52px] w-[52px] rounded-full bg-surface" />
          )}
          <View className="flex-1 gap-1">
            <Text className="font-display text-2xl text-foreground" numberOfLines={1}>
              {t?.name ?? ' '}
            </Text>
            <Pressable
              accessibilityHint="Opens the token on Solscan"
              accessibilityRole="link"
              className="flex-row items-center gap-1.5 self-start rounded-full bg-surface px-2.5 py-1"
              onPress={() => void Linking.openURL(`https://solscan.io/token/${address}`)}
            >
              <Text className="font-body-bold text-xs text-foreground">{t?.symbol ?? ''}</Text>
              <Text className="font-body text-xs text-muted">{shortAddress(address)}</Text>
              <Ionicons color={mutedColor} name="open-outline" size={11} />
            </Pressable>
          </View>
        </View>

        <View className="gap-2">
          <Text
            adjustsFontSizeToFit
            className="font-display text-[46px] leading-[50px] text-foreground"
            numberOfLines={1}
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {price(t?.priceUsd)}
          </Text>
          {t ? <DeltaBadge text={`${pct(t.change24hPct)} today`} tone={changeTone(t.change24hPct)} /> : null}
        </View>

        <Card className="gap-4 px-3 pb-3" tone="surface">
          {chart.isPending ? (
            <Skeleton className="h-40 w-full rounded-2xl bg-surface-secondary" />
          ) : chart.data ? (
            <PriceChart points={chart.data.points} />
          ) : (
            <View className="h-40" />
          )}
          <Segmented onChange={setRange} options={RANGES} value={range} />
        </Card>

        {check.isPending ? (
          <Card className="gap-3" tone="surface">
            <Skeleton className="h-6 w-1/2 rounded-full bg-surface-secondary" />
            <Skeleton className="h-14 w-full rounded-2xl bg-surface-secondary" />
          </Card>
        ) : check.isError ? (
          <Card tone="surface">
            <Text className="font-body text-sm text-muted">
              The check couldn&apos;t run right now. Pull down or come back in a moment.
            </Text>
          </Card>
        ) : verdict ? (
          <Card className="gap-2" tone={verdict.tone}>
            <View className="flex-row items-center gap-2">
              <Sparkle color={PALETTE.sky} size={14} />
              <Text className="font-body-extrabold text-sm text-sky">Before you buy</Text>
            </View>
            <Text accessibilityRole="header" className="font-display text-[30px] leading-[34px] text-sky">
              {verdict.label}
            </Text>
            <Text className="font-body text-[15px] leading-[21px] text-sky/85">{check.data.headline}</Text>
          </Card>
        ) : null}

        {findings.length > 0 ? (
          <Card className="gap-1 py-3" tone="surface">
            {visible.map((f) => (
              <FindingRow detail={f.detail} key={f.id} level={f.level} title={f.title} />
            ))}
            {findings.length > 5 ? (
              <Pressable accessibilityRole="button" className="py-2" onPress={() => setShowAll((s) => !s)}>
                <Text className="font-body-bold text-sm" style={{ color: tintColor }}>
                  {showAll ? 'Show fewer checks' : `Show all ${findings.length} checks`}
                </Text>
              </Pressable>
            ) : null}
            <Text className="pt-1 font-body text-xs text-muted">Facts from CoinGecko onchain data, not advice.</Text>
          </Card>
        ) : null}

        <View className="gap-3">
          <SectionTitle>Market</SectionTitle>
          <View className="flex-row flex-wrap gap-2">
            <Stat label="Liquidity" value={usd(t?.liquidityUsd, { compact: true })} />
            <Stat label="Traded in 24h" value={usd(t?.volume24hUsd, { compact: true })} />
            <Stat
              label={t?.marketCapUsd ? 'Market cap' : 'Fully diluted value'}
              value={usd(t?.marketCapUsd ?? t?.fdvUsd, { compact: true })}
            />
            <Stat
              label="Holders"
              value={token.data?.about?.holderCount ? token.data.about.holderCount.toLocaleString('en-US') : '—'}
            />
          </View>
        </View>

        {token.data?.about?.verified && token.data.about.description ? (
          <View className="gap-2">
            <SectionTitle>About</SectionTitle>
            <Text className="font-body leading-[22px] text-muted" numberOfLines={6}>
              {token.data.about.description}
            </Text>
            {token.data.about.websites[0] ? (
              <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(token.data.about!.websites[0]!)}>
                <Text className="font-body-bold" style={{ color: tintColor }}>
                  {token.data.about.websites[0]}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <CoinGeckoAttribution />
      </ShellUiPage>

      <View
        className="flex-row gap-3 border-t border-border bg-background px-5 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      >
        <Button className="flex-1" disabled={!t} label="Buy" onPress={() => trade('buy')} />
        <Button className="flex-1" disabled={!t} label="Sell" onPress={() => trade('sell')} variant="ghost" />
      </View>
    </View>
  )
}
