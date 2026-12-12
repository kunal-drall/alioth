import { Text, View } from 'react-native'

import type { ChainSummary, ChainToken, DiscoverToken, ThemeSummary, Why } from '@/features/alioth/api'
import { pct, price, usd } from '@/features/alioth/format'
import { ChangeText, TokenAvatar } from '@/features/alioth/ui/common'
import { PressableScale } from '@/features/alioth/ui/kit'

function ago(iso: string | null): string {
  if (!iso) return ''
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000)
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`
  return `${Math.round(s / 86_400)} days ago`
}

/** Where a "why it's moving" line came from, in words a beginner can check. */
export function whySource(why: Why): string {
  return why.kind === 'insight' ? `CoinGecko insight, ${ago(why.postedAt)}` : 'From CoinGecko market data'
}

/** A token that is moving, with one line on why. */
export function MoverRow({
  token,
  onPress,
  window = '24h',
}: {
  token: DiscoverToken
  onPress: () => void
  window?: '24h' | '7d'
}) {
  const change = window === '7d' ? token.change7dPct : token.change24hPct
  return (
    <PressableScale
      accessibilityHint={token.why.text}
      accessibilityLabel={`${token.symbol}, ${price(token.priceUsd)}, ${pct(change, { sign: true })} ${window === '7d' ? 'this week' : 'today'}`}
      accessibilityRole="button"
      className="flex-row gap-3.5 px-4 py-3.5"
      onPress={onPress}
      pressedScale={0.985}
    >
      <TokenAvatar symbol={token.symbol} uri={token.image} />
      <View className="flex-1 gap-1">
        <View className="flex-row items-baseline gap-2">
          <Text className="flex-1 font-body-medium text-base text-foreground" numberOfLines={1}>
            {token.symbol}
          </Text>
          <Text className="font-body-medium text-base text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
            {price(token.priceUsd)}
          </Text>
        </View>
        <View className="flex-row items-start gap-2">
          <Text className="flex-1 font-body text-[13px] leading-[18px] text-foreground" numberOfLines={2}>
            {token.why.text}
          </Text>
          <ChangeText className="text-xs" value={change} />
        </View>
        <Text className="font-body text-[11px] text-muted">{whySource(token.why)}</Text>
      </View>
    </PressableScale>
  )
}

/** A theme (CoinGecko category) as a compact card for a horizontal row. */
export function ThemeCard({ theme, onPress }: { theme: ThemeSummary; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityLabel={`${theme.title} theme`}
      accessibilityRole="button"
      className="w-[176px] gap-2.5 rounded-3xl border border-border bg-surface p-4"
      onPress={onPress}
      pressedScale={0.97}
    >
      <View className="flex-row">
        {theme.images.map((uri, i) => (
          <View key={uri} style={{ marginLeft: i === 0 ? 0 : -10 }}>
            <TokenAvatar size={28} symbol={theme.title} uri={uri} />
          </View>
        ))}
      </View>
      <Text className="font-body-semibold text-base text-foreground" numberOfLines={1}>
        {theme.title}
      </Text>
      <Text className="font-body text-xs leading-4 text-muted" numberOfLines={3}>
        {theme.blurb}
      </Text>
      <View className="flex-row items-center gap-1.5">
        <ChangeText className="text-xs" value={theme.change24hPct} />
        <Text className="font-body text-xs text-muted">today</Text>
      </View>
    </PressableScale>
  )
}

/** What Alioth can do on a chain, in a few words. */
export const CHAIN_MODE_LABEL = {
  trade: 'Buy and sell',
  practice: 'Practice trading',
  view: 'Check and follow',
} as const

/** A chain as a compact card for a horizontal row. */
export function ChainCard({ chain, onPress }: { chain: ChainSummary; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityHint={chain.blurb}
      accessibilityLabel={`${chain.name}: ${CHAIN_MODE_LABEL[chain.mode]}`}
      accessibilityRole="button"
      className="w-[136px] gap-2.5 rounded-3xl border border-border bg-surface p-4"
      onPress={onPress}
      pressedScale={0.97}
    >
      <TokenAvatar size={32} symbol={chain.name} uri={chain.image} />
      <View className="gap-0.5">
        <Text className="font-body-semibold text-base text-foreground" numberOfLines={1}>
          {chain.name}
        </Text>
        <Text className="font-body text-xs text-muted" numberOfLines={1}>
          {CHAIN_MODE_LABEL[chain.mode]}
        </Text>
      </View>
    </PressableScale>
  )
}

/** One coin in a chain's full list: its market value, and how much sits in that chain's pools. */
export function ChainTokenRow({
  token,
  orderBook,
  onPress,
}: {
  token: ChainToken
  orderBook: boolean
  onPress: () => void
}) {
  const detail = orderBook
    ? `${usd(token.marketCapUsd, { compact: true })} market value`
    : `${usd(token.marketCapUsd, { compact: true })} market value, ${usd(token.liquidityUsd, { compact: true })} in pools here`
  return (
    <PressableScale
      accessibilityLabel={`${token.symbol}, ${price(token.priceUsd)}`}
      accessibilityRole="button"
      className="flex-row items-center gap-3.5 px-4 py-3.5"
      onPress={onPress}
      pressedScale={0.985}
    >
      <TokenAvatar symbol={token.symbol} uri={token.image} />
      <View className="flex-1 gap-1">
        <Text className="font-body-medium text-base text-foreground" numberOfLines={1}>
          {token.symbol}
        </Text>
        <Text className="font-body text-xs text-muted" numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <View className="items-end gap-1">
        <Text className="font-body-medium text-base text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {price(token.priceUsd)}
        </Text>
        <ChangeText className="text-xs" value={token.change24hPct} />
      </View>
    </PressableScale>
  )
}
