import Ionicons from '@expo/vector-icons/Ionicons'
import { Stack, useRouter } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { CHAINS, type ChainId } from '@/features/alioth/chains'
import { useChainTokens, useChains, useTrending } from '@/features/alioth/queries'
import { CoinGeckoAttribution, EmptyState, ErrorState, LoadingRows, Pill } from '@/features/alioth/ui/common'
import { ChainTokenRow } from '@/features/alioth/ui/discover'
import { Button, Card, Divider, PageTitle, Segmented, SkyGlow } from '@/features/alioth/ui/kit'
import { TokenRow } from '@/features/alioth/ui/token-row'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

type Tab = 'trending' | 'all'

/** What you can do with tokens on this chain in Alioth. */
function modeLine(id: ChainId, name: string): { icon: keyof typeof Ionicons.glyphMap; text: string } {
  const mode = CHAINS[id].mode
  if (mode === 'trade')
    return { icon: 'swap-horizontal', text: 'Check any token here, then buy it, sell it or practice with it.' }
  if (mode === 'practice')
    return {
      icon: 'school-outline',
      text: `Check any token here and practice trading it. Real trades on ${name} are coming.`,
    }
  return {
    icon: 'eye-outline',
    text: `Check any token here and follow its price. Alioth doesn’t trade on ${name} yet.`,
  }
}

/** One chain: what's trending on it, and every coin CoinGecko lists there. */
export function ChainScreen({ id }: { id: ChainId }) {
  const router = useRouter()
  const { mutedColor } = useTheme()
  const [tab, setTab] = useState<Tab>('trending')
  const [withStablecoins, setWithStablecoins] = useState(false)
  const chains = useChains()
  const summary = chains.data?.chains.find((c) => c.id === id)
  const chain = CHAINS[id]
  const trending = useTrending(id)
  const all = useChainTokens(id, withStablecoins)
  const mode = modeLine(id, chain.name)

  const openToken = (address: string) => router.push({ pathname: '/token/[address]', params: { address, network: id } })
  const tokens = all.data?.pages.flatMap((p) => p.tokens) ?? []

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: '' }} />
      <SkyGlow height={320} />
      <PageTitle subtitle={summary?.blurb} title={chain.name} />

      <View className="flex-row items-start gap-2.5">
        <Ionicons color={mutedColor} name={mode.icon} size={18} style={{ marginTop: 1 }} />
        <Text className="flex-1 font-body text-sm leading-5 text-muted">{mode.text}</Text>
      </View>

      <Segmented
        onChange={setTab}
        options={[
          { value: 'trending', label: 'Trending', icon: 'flame-outline' },
          { value: 'all', label: 'All tokens', icon: 'list-outline' },
        ]}
        value={tab}
      />

      {tab === 'trending' ? (
        <>
          <Text className="font-body text-sm leading-5 text-muted">
            The most active tokens on {chain.name} over the last 6 hours.
          </Text>
          {trending.isPending ? (
            <LoadingRows />
          ) : trending.isError ? (
            <ErrorState error={trending.error} onRetry={() => void trending.refetch()} />
          ) : trending.data.tokens.length === 0 ? (
            <EmptyState
              detail="CoinGecko has no trending pools here right now."
              icon="pulse-outline"
              title="Quiet right now"
            />
          ) : (
            <Card className="p-0 py-1" tone="surface">
              {trending.data.tokens.slice(0, 25).map((t, i) => (
                <View key={t.address}>
                  {i > 0 ? <Divider className="mx-4" /> : null}
                  <TokenRow onPress={() => openToken(t.address)} orderBook={chain.orderBook} token={t} />
                </View>
              ))}
            </Card>
          )}
        </>
      ) : (
        <>
          <Text className="font-body text-sm leading-5 text-muted">
            Coins CoinGecko lists on {chain.name}, largest market value first.
            {chain.orderBook
              ? ''
              : ' Coins with under $50K in their pools here are left out: the check would call them very thin.'}
          </Text>
          <View className="flex-row gap-2">
            <Pill active={!withStablecoins} label="Without stablecoins" onPress={() => setWithStablecoins(false)} />
            <Pill active={withStablecoins} label="With stablecoins" onPress={() => setWithStablecoins(true)} />
          </View>
          {all.isPending ? (
            <LoadingRows />
          ) : all.isError && tokens.length === 0 ? (
            <ErrorState error={all.error} onRetry={() => void all.refetch()} />
          ) : tokens.length === 0 ? (
            <EmptyState
              detail="No coin on this chain passes the filters right now."
              icon="layers-outline"
              title="Nothing to show"
            />
          ) : (
            <>
              <Card className="p-0 py-1" tone="surface">
                {tokens.map((t, i) => (
                  <View key={t.address}>
                    {i > 0 ? <Divider className="mx-4" /> : null}
                    <ChainTokenRow onPress={() => openToken(t.address)} orderBook={chain.orderBook} token={t} />
                  </View>
                ))}
              </Card>
              {all.hasNextPage ? (
                <Button
                  className="self-center"
                  disabled={all.isFetchingNextPage}
                  label={all.isFetchingNextPage ? 'Loading…' : 'Show more'}
                  onPress={() => void all.fetchNextPage()}
                  size="md"
                  variant="secondary"
                />
              ) : null}
            </>
          )}
        </>
      )}

      <Text className="text-center font-body text-xs leading-4 text-muted">
        Facts, not advice. A list is a way to explore, not a recommendation.
      </Text>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
