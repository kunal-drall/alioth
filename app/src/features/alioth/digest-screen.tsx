import { Stack, useRouter } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Text, View } from 'react-native'

import { pct, usd } from '@/features/alioth/format'
import { useLeague, useMovers, usePracticePortfolio, useThemes } from '@/features/alioth/queries'
import { ChangeText, CoinGeckoAttribution, LoadingRows, SectionTitle } from '@/features/alioth/ui/common'
import { MoverRow } from '@/features/alioth/ui/discover'
import { Card, Divider, Figure } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** Sunday's read: your week in practice, then the market's week on Solana, all from CoinGecko. */
export function DigestScreen() {
  const router = useRouter()
  const wallet = useMobileWallet()
  const me = wallet.account?.address
  const league = useLeague(me)
  const practice = usePracticePortfolio(me)
  const movers = useMovers('7d')
  const themes = useThemes()
  const open = (address: string) => router.push({ pathname: '/token/[address]', params: { address } })

  const weekStart = league.data ? new Date(league.data.week.start).getTime() / 1000 : null
  const tradesThisWeek = weekStart && practice.data ? practice.data.trades.filter((t) => (t.blockTime ?? 0) >= weekStart).length : null
  const ranked = [...(themes.data?.themes ?? [])].filter((t) => t.change24hPct !== null).sort((a, b) => b.change24hPct! - a.change24hPct!)

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Your week' }} />
      {league.data ? (
        <Text className="font-body text-sm text-muted">
          {day(league.data.week.start)} to {day(new Date(new Date(league.data.week.end).getTime() - 1).toISOString())}
        </Text>
      ) : null}

      <Card className="gap-3" tone="glow">
        <Text className="font-body-medium text-sm text-muted">Your practice</Text>
        {!me ? (
          <Text className="font-body text-[15px] text-foreground">Connect your wallet to see your league place and practice results.</Text>
        ) : league.isPending || practice.isPending ? (
          <LoadingRows rows={2} />
        ) : (
          <>
            <Figure size={44}>{league.data?.you ? `#${league.data.you.rank} of ${league.data.entries.length >= 20 ? '20+' : league.data.entries.length}` : 'Not ranked'}</Figure>
            <Text className="font-body text-[15px] leading-6 text-foreground">
              {league.data?.you
                ? `${pct(league.data.you.returnPct, { sign: true })} on ${usd(league.data.you.investedUsd)} of practice money this week.`
                : `Make ${league.data?.minTrades ?? 2} practice trades to join next week’s league.`}{' '}
              {tradesThisWeek !== null ? `${tradesThisWeek} practice ${tradesThisWeek === 1 ? 'trade' : 'trades'} this week.` : ''}
            </Text>
            {practice.data ? (
              <Text className="font-body text-sm text-muted">
                All-time practice result {usd(practice.data.totals.realizedUsd + practice.data.totals.unrealizedUsd, { sign: true })}
              </Text>
            ) : null}
          </>
        )}
      </Card>

      <View className="gap-3">
        <SectionTitle>Biggest risers this week</SectionTitle>
        {movers.isPending ? <LoadingRows rows={3} /> : null}
        {movers.data ? (
          <Card className="gap-0 p-0 py-1" tone="surface">
            {movers.data.gainers.slice(0, 3).map((t, i) => (
              <View key={t.address}>
                {i > 0 ? <Divider className="mx-4" /> : null}
                <MoverRow onPress={() => open(t.address)} token={t} window="7d" />
              </View>
            ))}
          </Card>
        ) : null}
      </View>

      <View className="gap-3">
        <SectionTitle>Biggest fallers this week</SectionTitle>
        {movers.data ? (
          <Card className="gap-0 p-0 py-1" tone="surface">
            {movers.data.losers.slice(0, 3).map((t, i) => (
              <View key={t.address}>
                {i > 0 ? <Divider className="mx-4" /> : null}
                <MoverRow onPress={() => open(t.address)} token={t} window="7d" />
              </View>
            ))}
          </Card>
        ) : null}
      </View>

      {ranked.length > 0 ? (
        <View className="gap-3">
          <SectionTitle>Themes in the last 24 hours</SectionTitle>
          <Card className="gap-0 py-1" tone="surface">
            {ranked.map((t, i) => (
              <View key={t.id}>
                {i > 0 ? <Divider /> : null}
                <View className="flex-row items-center justify-between py-3">
                  <Text
                    className="font-body-medium text-[15px] text-foreground"
                    onPress={() => router.push({ pathname: '/theme/[id]', params: { id: t.id } })}
                  >
                    {t.title}
                  </Text>
                  <ChangeText value={t.change24hPct} />
                </View>
              </View>
            ))}
          </Card>
        </View>
      ) : null}
      <Text className="font-body text-xs text-muted">Facts, not financial advice. Crypto can lose value quickly.</Text>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
