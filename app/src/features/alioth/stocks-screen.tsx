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
import { Card, DeltaBadge, Divider, Figure, PageTitle, PressableScale, SkyGlow } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export function StocksScreen() {
  const router = useRouter()
  const stocks = useStocks()
  return (
    <ShellUiPage>
      <SkyGlow />
      <PageTitle subtitle="US stocks, tokenized on chain" title="Stocks" />
      <Card className="gap-1.5" tone="outline">
        <Text className="font-body-medium text-sm text-foreground">How these prices work</Text>
        <Text className="font-body text-sm leading-5 text-muted">
          Each price is the average across tokenized versions, not the stock exchange price. It can drift while markets
          are closed.
        </Text>
      </Card>
      {stocks.isPending ? (
        <LoadingRows />
      ) : stocks.isError ? (
        <ErrorState error={stocks.error} onRetry={() => void stocks.refetch()} />
      ) : (
        <Card className="p-0 py-1" tone="surface">
          {stocks.data.stocks.map((s, i) => (
            <View key={s.id}>
              {i > 0 ? <Divider className="mx-4" /> : null}
              <PressableScale
                accessibilityRole="button"
                className="flex-row items-center gap-3.5 px-4 py-3.5"
                onPress={() => router.push({ pathname: '/stock/[id]', params: { id: s.id } })}
                pressedScale={0.985}
              >
                <TokenAvatar symbol={s.symbol} uri={s.image} />
                <View className="flex-1 gap-1">
                  <Text className="font-body-medium text-base text-foreground">{s.symbol}</Text>
                  <Text className="font-body text-xs text-muted" numberOfLines={1}>
                    {s.name}
                  </Text>
                </View>
                <View className="items-end gap-1">
                  <Text
                    className="font-body-medium text-base text-foreground"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {price(s.priceUsd)}
                  </Text>
                  <ChangeText className="text-xs" value={s.change24hPct} />
                </View>
              </PressableScale>
            </View>
          ))}
        </Card>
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
  const anchor = s.reference ? 'the real share' : 'the average'
  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: s.symbol }} />
      <View className="flex-row items-center gap-3">
        <TokenAvatar size={48} symbol={s.symbol} uri={s.image} />
        <View className="flex-1 gap-1">
          <Text
            className="font-body-semibold text-2xl text-foreground"
            numberOfLines={1}
            style={{ letterSpacing: -0.6 }}
          >
            {s.name}
          </Text>
          <Text className="font-body text-xs text-muted">Tokenized stock</Text>
        </View>
      </View>
      <View className="gap-2.5">
        <Figure size={52}>{price(s.reference?.priceUsd ?? s.tokenizedAvgPriceUsd)}</Figure>
        <DeltaBadge text={`${pct(s.change24hPct)} today`} tone={changeTone(s.change24hPct)} />
        <Text className="font-body text-xs leading-4 text-muted">
          {s.reference
            ? `Share price tracked by ${s.reference.venues} stock perpetual markets. Tokens average ${price(s.tokenizedAvgPriceUsd)}.`
            : 'Average across tokenized versions. No share-price reference is available right now.'}
        </Text>
      </View>

      <View
        className="flex-row items-center gap-2.5 rounded-3xl border border-border bg-surface px-4 py-3"
        accessibilityLabel={s.market.label}
      >
        <View className={`h-2 w-2 rounded-full ${s.market.open ? 'bg-success' : 'bg-muted'}`} />
        <Text className="flex-1 font-body text-sm leading-5 text-foreground">{s.market.label}</Text>
      </View>
      {!s.market.open ? (
        <Text className="-mt-2 font-body text-xs leading-4 text-muted">
          While the market is closed, token prices can drift from the share price and gaps are common at the open.
        </Text>
      ) : null}

      <View className="gap-3">
        <SectionTitle>Versions on Solana</SectionTitle>
        <Text className="font-body text-sm leading-5 text-muted">
          Different issuers wrap the same stock. Compare each one&apos;s price with {anchor}, its liquidity, and what its
          issuer can do, before you pick one.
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
              className="gap-3 rounded-3xl border border-border bg-surface p-4"
              key={t.mint}
              onPress={() => router.push({ pathname: '/token/[address]', params: { address: t.mint } })}
              pressedScale={0.98}
            >
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1 gap-1">
                  <Text className="font-body-medium text-base text-foreground">{t.symbol}</Text>
                  <Text className="font-body text-xs text-muted" numberOfLines={1}>
                    {t.issuer ?? t.name}
                  </Text>
                </View>
                <Text className="font-body-medium text-base text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
                  {price(t.priceUsd)}
                </Text>
              </View>
              <View className="flex-row gap-2">
                <Stat
                  className="border-0 bg-surface-secondary"
                  label={s.reference ? 'Against the share' : 'Against average'}
                  value={pct(t.premiumPct, { sign: true })}
                />
                <Stat
                  className="border-0 bg-surface-secondary"
                  label="Liquidity"
                  value={usd(t.liquidityUsd, { compact: true })}
                />
              </View>
              {t.powers && t.powers.length > 0 ? (
                <View className="gap-2 pt-1">
                  <Text className="font-body-medium text-xs text-muted">What the issuer can do</Text>
                  {t.powers.map((p) => (
                    <View className="flex-row gap-2" key={p.title}>
                      <View
                        className={`mt-[7px] h-1.5 w-1.5 rounded-full ${p.level === 'warn' ? 'bg-warning' : 'bg-muted'}`}
                      />
                      <Text className="flex-1 font-body text-[13px] leading-[18px] text-foreground">{p.title}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </PressableScale>
          ))
        )}
      </View>
      <Card className="gap-1.5" tone="surface">
        <Text className="font-body-medium text-sm text-foreground">What you own</Text>
        <Text className="font-body text-sm leading-5 text-muted">{s.rightsNote}</Text>
      </Card>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
