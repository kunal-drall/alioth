import { Stack, useRouter } from 'expo-router'
import { Text, View } from 'react-native'

import { changeTone, pct, price, usd } from '@/features/alioth/format'
import { useStock, useStocks } from '@/features/alioth/queries'
import {
  ChangeText,
  CoinGeckoAttribution,
  EmptyState,
  ErrorState,
  LoadingRows,
  SectionTitle,
  Stat,
  TokenAvatar,
} from '@/features/alioth/ui/common'
import { Card, DeltaBadge, PageTitle, PressableScale } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export function StocksScreen() {
  const router = useRouter()
  const stocks = useStocks()
  return (
    <ShellUiPage>
      <PageTitle subtitle="US stocks, tokenized on chain" title="Stocks" />
      <Card className="gap-1.5" tone="lilac">
        <Text className="font-body-extrabold text-sm text-sky">How these prices work</Text>
        <Text className="font-body text-sm leading-5 text-sky/85">
          Each price is the average across tokenized versions, not the stock exchange price. It can drift while markets
          are closed.
        </Text>
      </Card>
      {stocks.isPending ? (
        <LoadingRows />
      ) : stocks.isError ? (
        <ErrorState error={stocks.error} onRetry={() => void stocks.refetch()} />
      ) : (
        <View className="gap-2">
          {stocks.data.stocks.map((s) => (
            <PressableScale
              accessibilityRole="button"
              className="flex-row items-center gap-3 rounded-3xl bg-surface px-3.5 py-3"
              key={s.id}
              onPress={() => router.push({ pathname: '/stock/[id]', params: { id: s.id } })}
              pressedScale={0.98}
            >
              <TokenAvatar symbol={s.symbol} uri={s.image} />
              <View className="flex-1 gap-0.5">
                <Text className="font-body-extrabold text-base text-foreground">{s.symbol}</Text>
                <Text className="font-body text-xs text-muted" numberOfLines={1}>
                  {s.name}
                </Text>
              </View>
              <View className="items-end gap-0.5">
                <Text
                  className="font-body-extrabold text-base text-foreground"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {price(s.priceUsd)}
                </Text>
                <ChangeText className="text-xs" value={s.change24hPct} />
              </View>
            </PressableScale>
          ))}
        </View>
      )}
      <Text className="text-center font-body text-xs text-muted">
        Whether you can hold tokenized stocks depends on where you live.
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
        <TokenAvatar size={52} symbol={s.symbol} uri={s.image} />
        <View className="flex-1 gap-0.5">
          <Text className="font-display text-2xl text-foreground" numberOfLines={1}>
            {s.name}
          </Text>
          <Text className="font-body text-xs text-muted">Tokenized stock</Text>
        </View>
      </View>
      <View className="gap-2">
        <Text
          adjustsFontSizeToFit
          className="font-display text-[46px] leading-[50px] text-foreground"
          numberOfLines={1}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {price(s.tokenizedAvgPriceUsd)}
        </Text>
        <DeltaBadge text={`${pct(s.change24hPct)} today`} tone={changeTone(s.change24hPct)} />
        <Text className="font-body text-xs text-muted">Average across tokenized versions</Text>
      </View>

      <View className="gap-3">
        <SectionTitle>Versions on Solana</SectionTitle>
        <Text className="font-body text-sm leading-5 text-muted">
          Different issuers wrap the same stock. Compare each one&apos;s price with the average, and its liquidity,
          before you pick one.
        </Text>
        {s.tokens.length === 0 ? (
          <EmptyState
            detail={
              s.otherChains
                ? `It's available on ${s.otherChains} other chain${s.otherChains > 1 ? 's' : ''}.`
                : undefined
            }
            icon="git-network-outline"
            title="No Solana version yet"
          />
        ) : (
          s.tokens.map((t) => (
            <PressableScale
              accessibilityRole="button"
              className="gap-3 rounded-[28px] bg-surface p-4"
              key={t.mint}
              onPress={() => router.push({ pathname: '/token/[address]', params: { address: t.mint } })}
              pressedScale={0.98}
            >
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1 gap-0.5">
                  <Text className="font-body-extrabold text-base text-foreground">{t.symbol}</Text>
                  <Text className="font-body text-xs text-muted" numberOfLines={1}>
                    {t.issuer ?? t.name}
                  </Text>
                </View>
                <Text
                  className="font-body-extrabold text-base text-foreground"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {price(t.priceUsd)}
                </Text>
              </View>
              <View className="flex-row gap-2">
                <Stat className="bg-surface-secondary" label="Compared with average" value={pct(t.spreadVsAvgPct)} />
                <Stat
                  className="bg-surface-secondary"
                  label="Liquidity"
                  value={usd(t.liquidityUsd, { compact: true })}
                />
              </View>
            </PressableScale>
          ))
        )}
      </View>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
