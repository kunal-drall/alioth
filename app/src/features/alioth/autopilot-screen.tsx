import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { Stack, useRouter } from 'expo-router'
import { useToast } from 'heroui-native/toast'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Text, View } from 'react-native'

import type { AutopilotStrategy, PracticePortfolio } from '@/features/alioth/api'
import { changeTone, pct, usd } from '@/features/alioth/format'
import { useAutopilot, useAutopilotStrategy, usePracticePortfolio } from '@/features/alioth/queries'
import { CoinGeckoAttribution, ErrorState, LoadingRows, Pill, SectionTitle, TokenAvatar } from '@/features/alioth/ui/common'
import { Button, Card, DeltaBadge, Divider, Figure, LineItem, PressableScale } from '@/features/alioth/ui/kit'
import { usePracticeTrade } from '@/features/alioth/use-trade'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { formatError } from '@/features/wallet/util/format-error'

const AMOUNTS = [100, 500, 1_000]
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (iso: string) => `${new Date(iso).getDate()} ${MONTHS[new Date(iso).getMonth()]}`

const DISCLAIMER = 'Practice money only. These are fixed rules, not advice, and past results don’t predict future ones.'

type Position = PracticePortfolio['positions'][number]

/** Your practice money in a strategy, if any. */
function useStake(strategyWallet: string | undefined): Position | undefined {
  const wallet = useMobileWallet()
  const practice = usePracticePortfolio(wallet.account?.address)
  return practice.data?.positions.find((p) => p.mint === strategyWallet && p.quantity > 1e-12)
}

export function AutopilotListScreen() {
  const router = useRouter()
  const list = useAutopilot()
  const wallet = useMobileWallet()
  const practice = usePracticePortfolio(wallet.account?.address)
  const stakeIn = (s: AutopilotStrategy) => practice.data?.positions.find((p) => p.mint === s.wallet && p.quantity > 1e-12)

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Autopilot' }} />
      <Text className="font-body text-[15px] leading-6 text-muted">
        Strategies that trade practice money by fixed rules, using CoinGecko data and Alioth’s check. Every trade says why. Put
        practice money in, or try to beat them in the weekly league.
      </Text>
      {list.isPending ? (
        <LoadingRows rows={3} />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        list.data.strategies.map((s) => (
          <StrategyCard
            key={s.id}
            onPress={() => router.push({ pathname: '/autopilot/[id]', params: { id: s.id } })}
            s={s}
            stake={stakeIn(s)}
          />
        ))
      )}
      <Text className="text-center font-body text-xs leading-4 text-muted">{DISCLAIMER}</Text>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

function StrategyCard({ s, stake, onPress }: { s: AutopilotStrategy; stake: Position | undefined; onPress: () => void }) {
  const { mutedColor } = useTheme()
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} pressedScale={0.985}>
      <Card className="gap-4" tone="surface">
        <View className="flex-row items-start gap-3">
          <View className="flex-1 gap-1">
            <Text className="font-body-semibold text-lg text-foreground">{s.name}</Text>
            <Text className="font-body text-sm leading-5 text-muted">{s.summary}</Text>
          </View>
          <Ionicons color={mutedColor} name="chevron-forward" size={18} style={{ marginTop: 4 }} />
        </View>
        <Value s={s} />
        <Holdings s={s} />
        {stake ? (
          <Text className="font-body-medium text-sm text-foreground">
            {`Your practice money: ${usd(stake.valueUsd)}, from ${usd(stake.costUsd)} put in`}
          </Text>
        ) : null}
      </Card>
    </PressableScale>
  )
}

function Value({ s, size = 'small' }: { s: AutopilotStrategy; size?: 'small' | 'large' }) {
  return (
    <View className="gap-2">
      <Text className="font-body text-sm text-muted">
        {s.startedAt ? `${usd(s.startUsd)} of practice money on ${day(s.startedAt)} is now` : `Starts with ${usd(s.startUsd)} of practice money`}
      </Text>
      <View className="flex-row flex-wrap items-center gap-3">
        <Figure size={size === 'large' ? 48 : 30}>{usd(s.valueUsd)}</Figure>
        {s.startedAt ? <DeltaBadge text={pct(s.returnPct, { sign: true })} tone={changeTone(s.returnPct)} /> : null}
      </View>
    </View>
  )
}

/** What the strategy holds, as shares of its money, with what's left in cash. */
function Holdings({ s }: { s: AutopilotStrategy }) {
  const cashPct = (s.cashUsd / s.valueUsd) * 100
  if (s.holdings.length === 0) {
    return (
      <Text className="font-body text-sm leading-5 text-muted">
        {s.tradeCount === 0 ? 'Makes its first trades at its next daily check.' : 'All in cash: nothing passes its rules right now.'}
      </Text>
    )
  }
  return (
    <View className="flex-row flex-wrap gap-2">
      {s.holdings.slice(0, 5).map((h) => (
        <View className="flex-row items-center gap-1.5 rounded-full bg-surface-secondary py-1 pl-1 pr-2.5" key={h.mint}>
          <TokenAvatar size={20} symbol={h.symbol} uri={h.image} />
          <Text className="font-body-medium text-xs text-foreground">{h.symbol}</Text>
          <Text className="font-body text-xs text-muted">{pct(h.sharePct, { sign: false, digits: 0 })}</Text>
        </View>
      ))}
      {cashPct >= 0.5 ? (
        <View className="flex-row items-center gap-1.5 rounded-full bg-surface-secondary px-2.5 py-1">
          <Text className="font-body-medium text-xs text-foreground">Cash</Text>
          <Text className="font-body text-xs text-muted">{pct(cashPct, { sign: false, digits: 0 })}</Text>
        </View>
      ) : null}
    </View>
  )
}

export function AutopilotScreen({ id }: { id: string }) {
  const router = useRouter()
  const { toast } = useToast()
  const { colors, mutedColor } = useTheme()
  const wallet = useMobileWallet()
  const strategy = useAutopilotStrategy(id)
  const s = strategy.data
  const stake = useStake(s?.wallet)
  const trade = usePracticeTrade()
  const [amount, setAmount] = useState(500)
  const [moving, setMoving] = useState<'in' | 'out' | null>(null)

  async function move(side: 'buy' | 'sell', usdAmount: number) {
    if (!s) return
    setMoving(side === 'buy' ? 'in' : 'out')
    try {
      const { order, result } = await trade.mutateAsync({ mint: s.wallet, side, usdAmount })
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.push({
        pathname: '/receipt',
        params: {
          mode: 'practice',
          signature: result.signature,
          explorerUrl: result.explorerUrl,
          side: order.summary.side,
          symbol: order.summary.symbol,
          quantity: String(order.summary.quantity),
          priceUsd: String(order.summary.priceUsd),
          usdAmount: String(order.summary.usdAmount),
          status: result.status,
        },
      })
    } catch (error) {
      toast.show({ description: formatError(error), label: 'Practice money not moved', placement: 'bottom', variant: 'danger' })
    } finally {
      setMoving(null)
    }
  }

  if (strategy.isPending) {
    return (
      <ShellUiPage>
        <LoadingRows rows={5} />
      </ShellUiPage>
    )
  }
  if (strategy.isError || !s) {
    return (
      <ShellUiPage>
        <ErrorState error={strategy.error} onRetry={() => void strategy.refetch()} />
      </ShellUiPage>
    )
  }

  const pnl = stake && stake.valueUsd !== null ? stake.valueUsd - stake.costUsd : null
  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: s.name }} />
      <Text className="font-body text-[15px] leading-6 text-muted">{s.summary}</Text>
      <Value s={s} size="large" />
      <Holdings s={s} />

      <View className="gap-3">
        <SectionTitle>Your practice money</SectionTitle>
        <Card className="gap-4" tone="surface">
          {stake ? (
            <View className="gap-0">
              <LineItem label="Worth now" strong value={usd(stake.valueUsd)} />
              <LineItem label="Put in" value={usd(stake.costUsd)} />
              <LineItem
                label="Profit and loss"
                value={
                  <Text
                    className="font-body-medium text-[15px]"
                    style={{ color: pnl && pnl > 0 ? colors.up : pnl && pnl < 0 ? colors.down : colors.foreground, fontVariant: ['tabular-nums'] }}
                  >
                    {usd(pnl, { sign: true })}
                  </Text>
                }
              />
            </View>
          ) : (
            <Text className="font-body text-sm leading-5 text-muted">
              Put practice money in and it rises and falls with the strategy. Take it out whenever you like, at the strategy’s
              value then.
            </Text>
          )}
          {wallet.account ? (
            <>
              <View className="flex-row gap-2">
                {AMOUNTS.map((a) => (
                  <Pill active={amount === a} key={a} label={usd(a)} onPress={() => setAmount(a)} />
                ))}
              </View>
              <Button
                disabled={moving !== null}
                label={stake ? `Put ${usd(amount)} more in` : `Put ${usd(amount)} in`}
                loading={moving === 'in'}
                onPress={() => void move('buy', amount)}
                size="md"
              />
              {stake ? (
                <Button
                  disabled={moving !== null}
                  label="Take it all out"
                  loading={moving === 'out'}
                  onPress={() => void move('sell', stake.quantity * s.unitPriceUsd)}
                  size="md"
                  variant="secondary"
                />
              ) : null}
            </>
          ) : (
            <Button label="Connect wallet" onPress={() => void wallet.connect().catch(() => undefined)} size="md" />
          )}
        </Card>
      </View>

      {s.holdings.length > 0 ? (
        <View className="gap-3">
          <SectionTitle>Holdings</SectionTitle>
          <Card className="p-0 py-1" tone="surface">
            {s.holdings.map((h, i) => (
              <View key={h.mint}>
                {i > 0 ? <Divider className="mx-4" /> : null}
                <PressableScale
                  accessibilityRole="button"
                  className="flex-row items-center gap-3 px-4 py-3"
                  onPress={() => router.push({ pathname: '/token/[address]', params: { address: h.mint } })}
                  pressedScale={0.985}
                >
                  <TokenAvatar size={32} symbol={h.symbol} uri={h.image} />
                  <Text className="flex-1 font-body-medium text-[15px] text-foreground">{h.symbol}</Text>
                  <View className="items-end gap-0.5">
                    <Text className="font-body-medium text-[15px] text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
                      {usd(h.valueUsd)}
                    </Text>
                    <Text className="font-body text-xs text-muted">{`${pct(h.sharePct, { sign: false, digits: 1 })} of the money`}</Text>
                  </View>
                </PressableScale>
              </View>
            ))}
            <Divider className="mx-4" />
            <View className="flex-row items-center gap-3 px-4 py-3">
              <Text className="flex-1 font-body-medium text-[15px] text-foreground">Cash</Text>
              <Text className="font-body-medium text-[15px] text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
                {usd(s.cashUsd)}
              </Text>
            </View>
          </Card>
        </View>
      ) : null}

      <View className="gap-3">
        <SectionTitle>Its rules</SectionTitle>
        <Card className="gap-3" tone="surface">
          {s.rules.map((r) => (
            <View className="flex-row gap-2.5" key={r}>
              <Ionicons color={mutedColor} name="ellipse" size={6} style={{ marginTop: 8 }} />
              <Text className="flex-1 font-body text-[15px] leading-[22px] text-foreground">{r}</Text>
            </View>
          ))}
        </Card>
      </View>

      <View className="gap-3">
        <SectionTitle>Trades, and why</SectionTitle>
        {s.trades.length === 0 ? (
          <Text className="font-body text-sm text-muted">No trades yet. It checks the market once a day.</Text>
        ) : (
          <Card className="p-0 py-1" tone="surface">
            {s.trades.map((t, i) => (
              <View key={t.signature}>
                {i > 0 ? <Divider className="mx-4" /> : null}
                <PressableScale
                  accessibilityRole="button"
                  className="gap-1.5 px-4 py-3"
                  onPress={() => router.push({ pathname: '/token/[address]', params: { address: t.mint } })}
                  pressedScale={0.985}
                >
                  <View className="flex-row items-baseline justify-between gap-3">
                    <Text className="flex-1 font-body-medium text-[15px] text-foreground">
                      {`${t.side === 'buy' ? 'Bought' : 'Sold'} ${usd(t.usd)} of ${t.symbol}`}
                    </Text>
                    <Text className="font-body text-xs text-muted">{t.at ? day(t.at) : ''}</Text>
                  </View>
                  {t.reason ? <Text className="font-body text-sm leading-5 text-muted">{t.reason}</Text> : null}
                </PressableScale>
              </View>
            ))}
          </Card>
        )}
      </View>

      <Text className="text-center font-body text-xs leading-4 text-muted">{DISCLAIMER}</Text>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
