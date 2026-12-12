import { Text, View } from 'react-native'

import type { TokenSummary } from '@/features/alioth/api'
import { price, usd } from '@/features/alioth/format'
import { ChangeText, TokenAvatar } from '@/features/alioth/ui/common'
import { PressableScale } from '@/features/alioth/ui/kit'

/**
 * One line of a token list. Lists sit inside a single card, separated by hairlines. On an order-book market
 * (Hyperliquid) there is no pool liquidity, so only trading volume shows.
 */
export function TokenRow({
  token,
  onPress,
  orderBook = false,
}: {
  token: TokenSummary
  onPress: () => void
  orderBook?: boolean
}) {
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
          {orderBook
            ? `${usd(token.volume24hUsd, { compact: true })} traded today`
            : `${usd(token.liquidityUsd, { compact: true })} liquidity, ${usd(token.volume24hUsd, { compact: true })} traded`}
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
