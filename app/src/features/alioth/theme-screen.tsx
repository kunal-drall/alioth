import { Stack, useRouter } from 'expo-router'
import { Text, View } from 'react-native'

import { useThemeDetail } from '@/features/alioth/queries'
import { ChangeText, CoinGeckoAttribution, EmptyState, ErrorState, LoadingRows } from '@/features/alioth/ui/common'
import { MoverRow } from '@/features/alioth/ui/discover'
import { Card, Divider, PageTitle, SkyGlow } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

/** One theme: the Solana coins in a CoinGecko category, largest first, each with why it is moving. */
export function ThemeScreen({ id }: { id: string }) {
  const router = useRouter()
  const theme = useThemeDetail(id)

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: '' }} />
      <SkyGlow height={320} />
      {theme.isPending ? (
        <LoadingRows rows={7} />
      ) : theme.isError ? (
        <ErrorState error={theme.error} onRetry={() => void theme.refetch()} />
      ) : (
        <>
          <PageTitle subtitle={theme.data.blurb} title={theme.data.title} />
          <View className="flex-row items-center gap-1.5">
            <ChangeText className="text-sm" value={theme.data.change24hPct} />
            <Text className="font-body text-sm text-muted">for the whole category today, across all chains</Text>
          </View>
          {theme.data.tokens.length === 0 ? (
            <EmptyState
              detail="No coin in this theme has enough liquidity on Solana right now."
              icon="layers-outline"
              title="Nothing to trade here yet"
            />
          ) : (
            <Card className="p-0 py-1" tone="surface">
              {theme.data.tokens.map((t, i) => (
                <View key={t.address}>
                  {i > 0 ? <Divider className="mx-4" /> : null}
                  <MoverRow onPress={() => router.push({ pathname: '/token/[address]', params: { address: t.address } })} token={t} />
                </View>
              ))}
            </Card>
          )}
          <Text className="text-center font-body text-xs leading-4 text-muted">
            Largest coins first. A theme is a way to explore, not a recommendation. Check each coin before you buy.
          </Text>
        </>
      )}
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
