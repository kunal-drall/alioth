import Ionicons from '@expo/vector-icons/Ionicons'
import { Stack, useRouter } from 'expo-router'
import { Skeleton } from 'heroui-native/skeleton'
import { useEffect, useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ApiError, type ChartRange, type CheckResult } from '@/features/alioth/api'
import { chainOf } from '@/features/alioth/chains'
import { changeTone, pct, price, shortAddress, usd } from '@/features/alioth/format'
import { useChart, useCheck, useToken, useTokenNetworks, useTokenStory } from '@/features/alioth/queries'
import {
  CoinGeckoAttribution,
  ErrorState,
  LoadingRows,
  FindingRow,
  SectionTitle,
  Stat,
  TokenAvatar,
} from '@/features/alioth/ui/common'
import { whySource } from '@/features/alioth/ui/discover'
import { Button, Card, DeltaBadge, Divider, Figure, IconButton, Segmented } from '@/features/alioth/ui/kit'
import { PriceChart } from '@/features/alioth/ui/price-chart'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const RANGES: { value: ChartRange; label: string }[] = [
  { value: '1d', label: '1D' },
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '1y', label: '1Y' },
]

const VERDICT: Record<CheckResult['verdict'], { label: string; tone: 'up' | 'caution' | 'down' }> = {
  'looks-standard': { label: 'Looks standard', tone: 'up' },
  'be-careful': { label: 'Be careful', tone: 'caution' },
  'high-risk': { label: 'High risk', tone: 'down' },
}

/** One token on any chain Discover covers. `network` comes from the link; without it, 0x means Base. */
export function TokenScreen({ address, network }: { address: string; network?: string }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { colors, mutedColor } = useTheme()
  const [range, setRange] = useState<ChartRange>('7d')
  const chain = chainOf(address, network)
  const token = useToken(address, chain.id)
  const check = useCheck(address, chain.id)
  const chart = useChart(address, range, chain.id)
  const [showAll, setShowAll] = useState(false)

  // A pasted, scanned or shared 0x address carries no chain and is tried on Base first. If Base doesn't know it,
  // find the chain it trades on and reopen the page there.
  const notOnBase = !network && chain.id === 'base' && token.error instanceof ApiError && token.error.status === 404
  const elsewhere = useTokenNetworks(address, notOnBase)
  const found = elsewhere.data?.networks.find((n) => n !== 'base')
  useEffect(() => {
    if (found) router.setParams({ network: found })
  }, [found, router])

  const t = token.data?.token
  const onBase = chain.id === 'base'
  const explorer = { name: chain.explorer.name, url: chain.explorer.url(address) }
  const trade = (side: 'buy' | 'sell') => router.push({ pathname: '/trade/[address]', params: { address, side } })

  if (token.isError) {
    return (
      <ShellUiPage>
        {notOnBase && (elsewhere.isPending || found) ? (
          <LoadingRows rows={4} />
        ) : (
          <ErrorState error={token.error} onRetry={() => void token.refetch()} />
        )}
      </ShellUiPage>
    )
  }

  const findings = check.data?.findings ?? []
  const visible = showAll ? findings : findings.slice(0, 5)
  const verdict = check.data ? VERDICT[check.data.verdict] : null
  const verdictColor = verdict ? colors[verdict.tone] : colors.muted

  return (
    <View className="flex-1 bg-background">
      <ShellUiPage>
        <Stack.Screen
          options={{
            title: t?.symbol ?? '',
            // Price alerts follow tokens on the chains Alioth trades on.
            headerRight: () =>
              chain.mode === 'view' ? null : (
                <IconButton
                  icon="notifications-outline"
                  label="Set a price alert"
                  onPress={() => router.push({ pathname: '/alerts/new', params: { mint: address } })}
                />
              ),
          }}
        />

        <View className="flex-row items-center gap-3.5">
          {t ? (
            <TokenAvatar size={48} symbol={t.symbol} uri={t.image} />
          ) : (
            <Skeleton className="h-12 w-12 rounded-full bg-surface" />
          )}
          <View className="flex-1 gap-1.5">
            <Text className="font-display text-[28px] leading-8 text-foreground" numberOfLines={1}>
              {t?.name ?? ' '}
            </Text>
            <View className="flex-row flex-wrap items-center gap-2">
              <Pressable
                accessibilityHint={`Opens the token on ${explorer.name}`}
                accessibilityRole="link"
                className="flex-row items-center gap-1.5 self-start rounded-full border border-border bg-surface px-2.5 py-1"
                onPress={() => void Linking.openURL(explorer.url)}
              >
                <Text className="font-body-medium text-xs text-foreground">{t?.symbol ?? ''}</Text>
                <Text className="font-body text-xs text-muted">{shortAddress(address)}</Text>
                <Ionicons color={mutedColor} name="open-outline" size={11} />
              </Pressable>
              {chain.id !== 'solana' ? (
                <View className="rounded-full bg-surface-secondary px-2.5 py-1">
                  <Text className="font-body-medium text-xs text-foreground">On {chain.name}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <View className="gap-2.5">
          <Figure size={56}>{price(t?.priceUsd)}</Figure>
          {t ? <DeltaBadge text={`${pct(t.change24hPct)} today`} tone={changeTone(t.change24hPct)} /> : null}
        </View>

        <Card className="gap-4 px-3 pb-3 pt-4" tone="surface">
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
          <Card className="gap-2.5 p-6" edge={`${verdictColor}55`} tone="surface">
            <View className="flex-row items-center gap-2.5">
              <View className="h-2 w-2 rounded-full" style={{ backgroundColor: verdictColor }} />
              <Text
                accessibilityRole="header"
                className="font-display text-[32px] leading-[36px]"
                style={{ color: verdictColor, letterSpacing: -0.3 }}
              >
                {verdict.label}
              </Text>
            </View>
            <Text className="font-body text-[15px] leading-[22px] text-foreground">{check.data.headline}</Text>
          </Card>
        ) : null}

        {findings.length > 0 ? (
          <Card className="gap-0 py-2" tone="surface">
            {visible.map((f) => (
              <FindingRow detail={f.detail} key={f.id} level={f.level} title={f.title} />
            ))}
            {findings.length > 5 ? (
              <Pressable accessibilityRole="button" className="py-2.5" onPress={() => setShowAll((s) => !s)}>
                <Text className="font-body-medium text-sm text-foreground underline">
                  {showAll ? 'Show fewer checks' : `Show all ${findings.length} checks`}
                </Text>
              </Pressable>
            ) : null}
            <Text className="pb-2 pt-1 font-body text-xs text-muted">
              Facts from CoinGecko onchain data, not advice.
            </Text>
          </Card>
        ) : null}

        <WhyMoving address={address} network={chain.id} />

        <View className="gap-3">
          <SectionTitle>Market</SectionTitle>
          <View className="flex-row flex-wrap gap-2.5">
            {chain.orderBook ? (
              <Stat label="Trades on" value="Order book" />
            ) : (
              <Stat label="Liquidity" value={usd(t?.liquidityUsd, { compact: true })} />
            )}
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
            <Text className="font-body text-[15px] leading-[23px] text-muted" numberOfLines={6}>
              {token.data.about.description}
            </Text>
            {token.data.about.websites[0] ? (
              <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(token.data.about!.websites[0]!)}>
                <Text className="font-body-medium text-foreground underline">{token.data.about.websites[0]}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <CoinGeckoAttribution />
      </ShellUiPage>

      {chain.mode === 'view' ? (
        <View
          className="flex-row items-center gap-3 border-t border-border bg-background px-5 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <Ionicons color={mutedColor} name="eye-outline" size={18} />
          <Text className="flex-1 font-body text-sm leading-5 text-muted">
            Alioth doesn&apos;t trade on {chain.name} yet. Check tokens here and follow their prices.
          </Text>
        </View>
      ) : (
        <View
          className="flex-row gap-3 border-t border-border bg-background px-5 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <Button
            className="flex-1"
            disabled={!t}
            label={onBase ? 'Practice buy' : 'Buy'}
            onPress={() => trade('buy')}
          />
          <Button
            className="flex-1"
            disabled={!t}
            label={onBase ? 'Practice sell' : 'Sell'}
            onPress={() => trade('sell')}
            variant="secondary"
          />
        </View>
      )}
    </View>
  )
}

function WhyMoving({ address, network }: { address: string; network: string }) {
  const story = useTokenStory(address, network)
  const { mutedColor } = useTheme()
  if (!story.data) return null
  const { why, news } = story.data
  return (
    <View className="gap-3">
      <SectionTitle>Why it&apos;s moving</SectionTitle>
      <Card className="gap-2" tone="surface">
        <Text className="font-body-medium text-[15px] leading-[22px] text-foreground">{why.text}</Text>
        {why.detail ? <Text className="font-body text-sm leading-5 text-muted">{why.detail}</Text> : null}
        <Text className="font-body text-xs text-muted">{whySource(why)}</Text>
      </Card>
      {news.length > 0 ? (
        <Card className="p-0 py-1" tone="surface">
          {news.map((a, i) => (
            <View key={a.url}>
              {i > 0 ? <Divider className="mx-4" /> : null}
              <Pressable
                accessibilityHint={`Opens the article on ${a.source}`}
                accessibilityRole="link"
                className="flex-row items-start gap-3 px-4 py-3"
                onPress={() => void Linking.openURL(a.url)}
              >
                <View className="flex-1 gap-1">
                  <Text className="font-body-medium text-sm leading-5 text-foreground" numberOfLines={2}>
                    {a.title}
                  </Text>
                  <Text className="font-body text-xs text-muted">{a.source}</Text>
                </View>
                <Ionicons color={mutedColor} name="open-outline" size={14} style={{ marginTop: 3 }} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  )
}
