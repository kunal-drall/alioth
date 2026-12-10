import { Pressable, Text, View } from 'react-native'

import type { TokenSummary } from '@/features/alioth/api'
import { price, usd } from '@/features/alioth/format'
import { ChangeText, TokenAvatar } from '@/features/alioth/ui/common'

export function TokenRow({ token, onPress }: { token: TokenSummary; onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel={`${token.symbol}, ${price(token.priceUsd)}`}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-2xl px-1 py-2.5 active:bg-neutral-100 dark:active:bg-neutral-900"
      onPress={onPress}
    >
      <TokenAvatar symbol={token.symbol} uri={token.image} />
      <View className="flex-1 gap-0.5">
        <Text className="font-semibold text-neutral-900 dark:text-neutral-50" numberOfLines={1}>
          {token.symbol}
        </Text>
        <Text className="text-xs text-neutral-500" numberOfLines={1}>
          Liquidity {usd(token.liquidityUsd, { compact: true })} · Vol {usd(token.volume24hUsd, { compact: true })}
        </Text>
      </View>
      <View className="items-end gap-0.5">
        <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{price(token.priceUsd)}</Text>
        <ChangeText className="text-xs" value={token.change24hPct} />
      </View>
    </Pressable>
  )
}
