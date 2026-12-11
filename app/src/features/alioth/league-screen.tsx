import Ionicons from '@expo/vector-icons/Ionicons'
import { Stack, useRouter } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Pressable, Text, View } from 'react-native'

import type { LeagueEntry } from '@/features/alioth/api'
import { pct, shortAddress, usd } from '@/features/alioth/format'
import { useLeague } from '@/features/alioth/queries'
import { CoinGeckoAttribution, EmptyState, ErrorState, LoadingRows, SectionTitle } from '@/features/alioth/ui/common'
import { Button, Card } from '@/features/alioth/ui/kit'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

function endsIn(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now()
  const days = Math.floor(ms / 86_400_000)
  if (days >= 2) return `Ends in ${days} days`
  const hours = Math.max(1, Math.round(ms / 3_600_000))
  return `Ends in ${hours} hour${hours === 1 ? '' : 's'}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "30 Nov – 6 Dec", in UTC like the league itself. */
function weekRange(start: string, end: string): string {
  const a = new Date(start)
  const b = new Date(new Date(end).getTime() - 1)
  return `${a.getUTCDate()} ${MONTHS[a.getUTCMonth()]} – ${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`
}

function ReturnText({ value }: { value: number }) {
  const { colors } = useTheme()
  return (
    <Text
      className="font-body-semibold text-base"
      style={{ color: value > 0 ? colors.up : value < 0 ? colors.down : colors.foreground, fontVariant: ['tabular-nums'] }}
    >
      {pct(value, { sign: true })}
    </Text>
  )
}

function Row({ e, you }: { e: LeagueEntry; you: boolean }) {
  const { colors } = useTheme()
  const router = useRouter()
  const autopilot = e.autopilot
  return (
    <Pressable
      accessibilityRole={autopilot ? 'button' : undefined}
      className="flex-row items-center gap-3 py-3"
      disabled={!autopilot}
      onPress={autopilot ? () => router.push({ pathname: '/autopilot/[id]', params: { id: autopilot } }) : undefined}
    >
      <Text className="w-7 font-body-semibold text-base text-muted" style={{ fontVariant: ['tabular-nums'] }}>
        {e.rank}
      </Text>
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-1.5">
          <Text className="shrink font-body-medium text-[15px] text-foreground" numberOfLines={1}>
            {e.name ?? shortAddress(e.wallet)}
            {you ? ' (you)' : ''}
          </Text>
          {e.seeker ? <Ionicons accessibilityLabel="Seeker verified" color={colors.up} name="checkmark-circle" size={14} /> : null}
          {autopilot ? <Ionicons accessibilityLabel="Autopilot strategy" color={colors.muted} name="navigate-circle-outline" size={15} /> : null}
        </View>
        <Text className="font-body text-xs text-muted">
          {e.trades} trades · {usd(e.investedUsd, { compact: true })} put in
        </Text>
      </View>
      <ReturnText value={e.returnPct} />
    </Pressable>
  )
}

export function LeagueScreen() {
  const router = useRouter()
  const wallet = useMobileWallet()
  const me = wallet.account?.address
  const league = useLeague(me)

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Weekly league' }} />
      {league.isPending ? (
        <LoadingRows rows={6} />
      ) : league.isError ? (
        <ErrorState error={league.error} onRetry={() => void league.refetch()} />
      ) : (
        <>
          <Card className="gap-2" tone="glow">
            <Text className="font-body-medium text-sm text-muted">
              {endsIn(league.data.week.end)} · {league.data.players} {league.data.players === 1 ? 'player' : 'players'} this week
            </Text>
            {league.data.you ? (
              <>
                <Text className="font-display text-5xl text-foreground" style={{ letterSpacing: -1 }}>
                  #{league.data.you.rank}
                </Text>
                <Text className="font-body text-[15px] text-foreground">
                  {pct(league.data.you.returnPct, { sign: true })} on {usd(league.data.you.investedUsd)} of practice money (
                  {usd(league.data.you.pnlUsd, { sign: true })})
                </Text>
              </>
            ) : (
              <>
                <Text className="font-body-semibold text-xl text-foreground">You’re not ranked yet</Text>
                <Text className="font-body text-[15px] leading-6 text-muted">
                  Make {league.data.minTrades} practice trades this week to join. It costs nothing: Alioth pays the fee and no real money moves.
                </Text>
                <Button className="mt-2 self-start" label="Find a token" onPress={() => router.navigate('/')} size="md" />
              </>
            )}
          </Card>

          <View className="gap-1">
            <SectionTitle>This week</SectionTitle>
            {league.data.entries.length === 0 ? (
              <EmptyState
                detail="No one has made two practice trades this week yet. The first to do it leads."
                icon="trophy-outline"
                title="The board is empty"
              />
            ) : (
              <Card className="gap-0 py-1" tone="surface">
                {league.data.entries.map((e) => (
                  <Row e={e} key={e.wallet} you={e.wallet === me} />
                ))}
              </Card>
            )}
            {league.data.entries.some((e) => e.autopilot) ? (
              <Text className="pt-2 font-body text-xs leading-4 text-muted">
                Autopilot strategies play too, with their own practice money. Practice money you put into one doesn’t count toward
                your place: the league ranks your own picks.
              </Text>
            ) : null}
          </View>

          {league.data.lastWeek ? (
            <View className="gap-1">
              <SectionTitle>Last week’s final</SectionTitle>
              <Text className="font-body text-sm text-muted">
                {weekRange(league.data.lastWeek.week.start, league.data.lastWeek.week.end)} · {league.data.lastWeek.players}{' '}
                {league.data.lastWeek.players === 1 ? 'player' : 'players'} · valued at the prices when the week closed
              </Text>
              <Card className="gap-0 py-1" tone="surface">
                {league.data.lastWeek.entries.map((e) => (
                  <Row e={e} key={e.wallet} you={e.wallet === me} />
                ))}
              </Card>
            </View>
          ) : null}

          <View className="gap-2">
            <SectionTitle>How it works</SectionTitle>
            <Text className="font-body text-sm leading-5 text-muted">
              Ranked by the return on the practice money you put in since Monday 00:00 UTC, counting sales and what you still hold at
              CoinGecko’s live prices. When the week ends, the board is frozen at the prices of that moment. Every trade is recorded on Solana devnet, so anyone can check the board. A green tick means the
              wallet holds a Seeker Genesis Token.
            </Text>
          </View>
          <CoinGeckoAttribution />
        </>
      )}
    </ShellUiPage>
  )
}
