import { Text, View } from 'react-native'

import type { TokenSummary } from '@/features/alioth/api'
import { price, usd } from '@/features/alioth/format'
import { ChangeText, TokenAvatar } from '@/features/alioth/ui/common'
import { PressableScale } from '@/features/alioth/ui/kit'

export function TokenRow({ token, onPress }: { token: TokenSummary; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityLabel={`${token.symbol}, ${price(token.priceUsd)}`}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-3xl bg-surface px-3.5 py-3"
      onPress={onPress}
      pressedScale={0.98}
    >
      <TokenAvatar symbol={token.symbol} uri={token.image} />
      <View className="flex-1 gap-0.5">
        <Text className="font-body-extrabold text-base text-foreground" numberOfLines={1}>
          {token.symbol}
        </Text>
        <Text className="font-body text-xs text-muted" numberOfLines={1}>
          {usd(token.liquidityUsd, { compact: true })} liquidity, {usd(token.volume24hUsd, { compact: true })} traded
        </Text>
      </View>
      <View className="items-end gap-0.5">
        <Text className="font-body-extrabold text-base text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {price(token.priceUsd)}
        </Text>
        <ChangeText className="text-xs" value={token.change24hPct} />
      </View>
    </PressableScale>
  )
}
