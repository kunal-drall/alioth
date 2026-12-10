import { Stack, useRouter } from 'expo-router'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import { pct, price, usd } from '@/features/alioth/format'
import { useStock, useStocks } from '@/features/alioth/queries'
import {
  ChangeText,
  CoinGeckoAttribution,
  EmptyState,
  ErrorState,
  LoadingRows,
  SectionTitle,
  TokenAvatar,
} from '@/features/alioth/ui/common'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export function StocksScreen() {
  const router = useRouter()
  const stocks = useStocks()
  return (
    <ShellUiPage>
      <Text className="text-sm text-neutral-500">
        Tokenized versions of US stocks. Prices are the average across tokenized versions, not the stock exchange price,
        and can drift when markets are closed.
      </Text>
      {stocks.isPending ? (
        <LoadingRows />
      ) : stocks.isError ? (
        <ErrorState error={stocks.error} onRetry={() => void stocks.refetch()} />
      ) : (
        <View>
          {stocks.data.stocks.map((s) => (
            <Pressable
              className="flex-row items-center gap-3 rounded-2xl px-1 py-2.5 active:bg-neutral-100 dark:active:bg-neutral-900"
              key={s.id}
              onPress={() => router.push({ pathname: '/stock/[id]', params: { id: s.id } })}
            >
              <TokenAvatar symbol={s.symbol} uri={s.image} />
              <View className="flex-1">
                <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{s.symbol}</Text>
                <Text className="text-xs text-neutral-500" numberOfLines={1}>
                  {s.name}
                </Text>
              </View>
              <View className="items-end">
                <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{price(s.priceUsd)}</Text>
                <ChangeText className="text-xs" value={s.change24hPct} />
              </View>
            </Pressable>
          ))}
        </View>
      )}
      <Text className="text-center text-xs text-neutral-500">
        Availability of tokenized stocks depends on where you live.
      </Text>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

export function StockScreen({ id }: { id: string }) {
  const router = useRouter()
  const stock = useStock(id)
  if (stock.isPending) {
    return (
      <ShellUiPage>
        <LoadingRows rows={4} />
      </ShellUiPage>
    )
  }
  if (stock.isError) {
    return (
      <ShellUiPage>
        <ErrorState error={stock.error} onRetry={() => void stock.refetch()} />
      </ShellUiPage>
    )
  }
  const s = stock.data
  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: s.symbol }} />
      <View className="flex-row items-center gap-3">
        <TokenAvatar size={44} symbol={s.symbol} uri={s.image} />
        <View className="flex-1">
          <Text className="text-xl font-bold text-neutral-900 dark:text-neutral-50">{s.name}</Text>
          <Text className="text-xs text-neutral-500">Tokenized stock</Text>
        </View>
      </View>
      <View className="gap-1">
        <Text className="text-4xl font-bold text-neutral-900 dark:text-neutral-50">
          {price(s.tokenizedAvgPriceUsd)}
        </Text>
        <View className="flex-row items-center gap-2">
          <ChangeText value={s.change24hPct} />
          <Text className="text-sm text-neutral-500">24h · average across tokenized versions</Text>
        </View>
      </View>

      <View className="gap-2">
        <SectionTitle>Versions on Solana</SectionTitle>
        <Text className="text-sm text-neutral-500">
          Different issuers wrap the same stock. Compare price against the average and liquidity before you pick one.
        </Text>
        {s.tokens.length === 0 ? (
          <EmptyState
            detail={
              s.otherChains ? `Available on ${s.otherChains} other chain${s.otherChains > 1 ? 's' : ''}.` : undefined
            }
            icon="git-network-outline"
            title="No Solana version yet"
          />
        ) : (
          s.tokens.map((t) => (
            <Pressable
              key={t.mint}
              onPress={() => router.push({ pathname: '/token/[address]', params: { address: t.mint } })}
            >
              <Card className="gap-1 p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{t.symbol}</Text>
                  <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{price(t.priceUsd)}</Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-xs text-neutral-500">{t.issuer ?? t.name}</Text>
                  <Text className="text-xs text-neutral-500">
                    {pct(t.spreadVsAvgPct)} vs avg · liquidity {usd(t.liquidityUsd, { compact: true })}
                  </Text>
                </View>
              </Card>
            </Pressable>
          ))
        )}
      </View>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
