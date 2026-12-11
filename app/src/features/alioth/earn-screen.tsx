import { Stack, useRouter } from 'expo-router'
import { useToast } from 'heroui-native/toast'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import { useMemo, useState } from 'react'
import { Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { EarnOption } from '@/features/alioth/api'
import { MAINNET_CLUSTER_ID, SOL_MINT } from '@/features/alioth/config'
import { amount as fmtAmount, pct, usd } from '@/features/alioth/format'
import { useCheck, useEarn, useServerHealth, useWalletPortfolio } from '@/features/alioth/queries'
import { RealQuote } from '@/features/alioth/trade-screen'
import { CoinGeckoAttribution, ErrorState, FindingRow, LoadingRows, Pill, SectionTitle, TokenAvatar } from '@/features/alioth/ui/common'
import { Button, Card, Segmented } from '@/features/alioth/ui/kit'
import { useQuote, useRealSwap } from '@/features/alioth/use-trade'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'

/** SOL left in the wallet after "Max": network fees plus a possible token-account deposit. */
const SOL_RESERVE = 0.005
/** Below this, a wallet can't pay the network fee and token-account deposit for a USDC deposit. */
const SOL_FOR_FEES = 0.003

type Direction = 'in' | 'out'

export function EarnScreen() {
  const earn = useEarn()
  const [picked, setPicked] = useState<string | null>(null)
  const options = earn.data?.options ?? []
  const current = options.find((o) => o.id === picked) ?? options[0]
  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: 'Earn' }} />
      {earn.isPending ? (
        <ShellUiPage>
          <LoadingRows rows={5} />
        </ShellUiPage>
      ) : earn.isError ? (
        <ShellUiPage>
          <ErrorState error={earn.error} onRetry={() => void earn.refetch()} />
        </ShellUiPage>
      ) : current ? (
        <EarnOptionView
          key={current.id}
          onPick={options.length > 1 ? setPicked : undefined}
          option={current}
          options={options}
        />
      ) : null}
    </View>
  )
}

function EarnOptionView({
  option: o,
  options,
  onPick,
}: {
  option: EarnOption
  options: EarnOption[]
  onPick?: (id: string) => void
}) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { mutedColor } = useTheme()
  const { toast } = useToast()
  const wallet = useMobileWallet()
  const { cluster, setCluster } = useAppCluster()
  const isReal = cluster.id === MAINNET_CLUSTER_ID
  const address = wallet.account?.address
  const portfolio = useWalletPortfolio(isReal ? address : undefined)
  const check = useCheck(o.mint)
  const health = useServerHealth()
  const swap = useRealSwap()
  const [direction, setDirection] = useState<Direction>('in')
  const [text, setText] = useState('')

  const base = o.base.symbol
  const native = o.base.native ?? o.base.mint === SOL_MINT
  const baseMint = native ? SOL_MINT : o.base.mint
  const baseDecimals = o.base.decimals ?? (native ? 9 : 6)
  const lending = o.kind === 'lending'

  const holdings = portfolio.data?.holdings ?? []
  const solHeld = holdings.find((h) => h.native)?.amount ?? 0
  const baseHeld = native ? solHeld : (holdings.find((h) => h.address === o.base.mint)?.amount ?? 0)
  const tokenHeld = holdings.find((h) => h.address === o.mint)?.amount ?? 0
  const available = direction === 'in' ? (native ? Math.max(0, solHeld - SOL_RESERVE) : baseHeld) : tokenHeld
  const unit = direction === 'in' ? base : o.symbol
  const value = Number(text.replace(',', '.'))
  const tooSmall = !Number.isFinite(value) || value < (native ? 0.001 : 0.01)
  const tooBig = portfolio.isSuccess && value > available + 1e-9
  const valid = !tooSmall && !tooBig
  // Network fees are paid in SOL, so a USDC-only wallet can't send the swap.
  const needsSol = !native && portfolio.isSuccess && solHeld < SOL_FOR_FEES

  const quoteParams = useMemo(() => {
    if (!isReal || !valid) return null
    const decimals = direction === 'in' ? baseDecimals : o.decimals
    return {
      inputMint: direction === 'in' ? baseMint : o.mint,
      outputMint: direction === 'in' ? o.mint : baseMint,
      amount: BigInt(Math.floor(value * 10 ** decimals)),
      wallet: address,
    }
  }, [isReal, valid, direction, baseDecimals, baseMint, o.mint, o.decimals, value, address])
  const quote = useQuote(quoteParams)

  function presets(): { label: string; amount: number }[] {
    if (direction === 'in') {
      const steps = native ? [0.1, 0.5, 1] : [10, 50, 100]
      return steps.map((a) => ({ label: `${a} ${base}`, amount: a })).concat([{ label: 'Max', amount: available }])
    }
    return [0.25, 0.5, 1].map((f) => ({ label: f === 1 ? 'All' : `${f * 100}%`, amount: tokenHeld * f }))
  }

  async function run() {
    if (!quote.data) return
    try {
      const res = await swap.mutateAsync(quote.data.quoteId)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.replace({ pathname: '/receipt', params: { mode: 'real', signature: res.signature, quoteId: res.quoteId, wallet: res.wallet } })
    } catch (error) {
      toast.show({ description: formatError(error), label: 'Swap not sent', placement: 'bottom', variant: 'danger' })
    }
  }

  const checkLevel = check.data?.verdict === 'high-risk' ? 'risk' : check.data?.verdict === 'be-careful' ? 'warn' : 'ok'

  return (
    <>
      <ShellUiPage>
        {onPick ? (
          <Segmented
            onChange={onPick}
            options={options.map((x) => ({ value: x.id, label: `Earn on ${x.base.symbol}` }))}
            value={o.id}
          />
        ) : null}

        <Card className="gap-3" tone="glow">
          <View className="flex-row items-center gap-3">
            <TokenAvatar size={40} symbol={o.symbol} uri={o.image} />
            <View className="flex-1">
              <Text className="font-body-semibold text-lg text-foreground">{o.title}</Text>
              <Text className="font-body text-sm text-muted">
                {o.symbol}, run by {o.provider}
              </Text>
            </View>
          </View>
          {o.earned ? (
            <View className="gap-1">
              <Text className="font-display text-5xl text-foreground" style={{ letterSpacing: -1 }}>
                {pct(o.earned.pct, { digits: 1 })}
              </Text>
              <Text className="font-body text-[15px] leading-6 text-foreground">
                more {base} over the last {o.earned.days >= 360 ? '12 months' : `${o.earned.days} days`}
              </Text>
            </View>
          ) : o.rate ? (
            <View className="gap-1">
              <Text className="font-display text-5xl text-foreground" style={{ letterSpacing: -1 }}>
                {o.rate.pct.toFixed(2)}%
              </Text>
              <Text className="font-body text-[15px] leading-6 text-foreground">a year, at today’s rate</Text>
            </View>
          ) : null}
          <Text className="font-body text-sm leading-5 text-muted">
            {o.valueInBase ? `1 ${o.symbol} is worth ${o.valueInBase.toFixed(4)} ${base} today. ` : ''}
            {o.earned
              ? 'Measured from CoinGecko prices. Past results, not a promise.'
              : o.rate
                ? `Price from CoinGecko. The rate is ${o.rate.source}’s: ${o.rate.lendingPct.toFixed(2)}% interest plus ${o.rate.rewardsPct.toFixed(2)}% rewards. It moves every day with demand to borrow ${base}.`
                : 'Price from CoinGecko.'}
          </Text>
        </Card>

        {isReal && address && tokenHeld > 0 ? (
          <Card className="gap-1" tone="surface">
            <Text className="font-body text-sm text-muted">You hold</Text>
            <Text className="font-body-semibold text-xl text-foreground">
              {fmtAmount(tokenHeld)} {o.symbol}
            </Text>
            <Text className="font-body text-sm text-muted">
              {o.valueInBase ? `about ${fmtAmount(tokenHeld * o.valueInBase)} ${base}, ` : ''}
              {usd(o.priceUsd ? tokenHeld * o.priceUsd : null)}
            </Text>
          </Card>
        ) : null}

        <View className="gap-2">
          <SectionTitle>How it earns</SectionTitle>
          <Text className="font-body text-[15px] leading-6 text-muted">
            {lending
              ? `${o.provider} lends your ${base} to borrowers, who must lock up more than they borrow as collateral and pay interest. Instead of sending you payments, each ${o.symbol} becomes worth a little more ${base} over time.${o.rate ? ` ${usd(o.rate.depositsUsd, { compact: true })} is deposited today.` : ''}`
              : `Solana pays validators for securing the network. ${o.provider} stakes the ${base} it receives across many validators and passes the rewards on. Instead of sending you payments, each ${o.symbol} becomes worth a little more ${base} every few days.`}
          </Text>
        </View>

        <View className="gap-0">
          <SectionTitle>What to know</SectionTitle>
          {lending ? (
            <>
              <FindingRow
                detail={`${o.symbol} grows in ${base}. ${base} is a stablecoin meant to stay at $1, so its dollar value moves very little.`}
                level="info"
                title="Stays close to a dollar"
              />
              <FindingRow
                detail={`You can swap back to ${base} at any time, and each swap’s cost is shown before you approve it. To protect the pool, ${o.provider} paces how much can leave within a few hours across all users.${o.rate?.withdrawableUsd ? ` Right now ${usd(o.rate.withdrawableUsd, { compact: true })} can be withdrawn.` : ''}`}
                level="info"
                title="No lock-up"
              />
              <FindingRow
                detail={`Your ${base} sits in ${o.provider}’s lending program. A bug in it, or loans whose collateral falls faster than it can be sold, could lose some of it.`}
                level="warn"
                title="Smart-contract and borrower risk"
              />
              {o.mintedByProvider ? (
                <FindingRow
                  detail={`Checked onchain: ${o.provider}’s lending program creates ${o.symbol} when you deposit and removes it when you withdraw. You leave through ${o.provider}, not by selling in a pool, so Alioth’s usual check for traded tokens doesn’t apply.`}
                  level="ok"
                  title={`Issued by ${o.provider}`}
                />
              ) : check.data ? (
                <FindingRow detail={check.data.headline} level={checkLevel} title="Alioth’s check of the token" />
              ) : null}
            </>
          ) : (
            <>
              <FindingRow
                detail={`${o.symbol} grows in ${base}. Its dollar value still rises and falls with ${base}’s price.`}
                level="info"
                title="The dollar value still moves"
              />
              <FindingRow
                detail={`You can swap back to ${base} at any time. Each swap has a small trading cost, shown before you approve it.`}
                level="info"
                title="No lock-up"
              />
              <FindingRow
                detail={`Your ${base} sits in ${o.provider}’s stake pool program. A bug in it, or penalties on its validators, could lose some of it.`}
                level="warn"
                title="Smart-contract risk"
              />
              {check.data ? (
                <FindingRow detail={check.data.headline} level={checkLevel} title="Alioth’s check of the token" />
              ) : null}
            </>
          )}
        </View>

        {!address ? null : !isReal ? (
          <Card className="gap-3" tone="surface">
            <Text className="font-body-semibold text-lg text-foreground">Try it first with practice money</Text>
            <Text className="font-body text-[15px] leading-6 text-muted">
              Buy {o.symbol} in practice mode at its live price and watch it in your practice portfolio. Earning for real needs{' '}
              {base} on Solana mainnet.
            </Text>
            <View className="flex-row gap-3">
              <Button
                className="flex-1"
                label="Practice buy"
                onPress={() => router.push({ pathname: '/trade/[address]', params: { address: o.mint, side: 'buy' } })}
                size="md"
              />
              <Button
                className="flex-1"
                label="Switch to real"
                onPress={() => setCluster(MAINNET_CLUSTER_ID as SolanaClusterId)}
                size="md"
                variant="secondary"
              />
            </View>
          </Card>
        ) : (
          <View className="gap-4">
            <Segmented
              onChange={(d: Direction) => {
                setDirection(d)
                setText('')
              }}
              options={[
                { value: 'in' as const, label: 'Start earning', icon: 'trending-up-outline' as const },
                { value: 'out' as const, label: `Back to ${base}`, icon: 'arrow-undo-outline' as const },
              ]}
              value={direction}
            />
            <View className="items-center gap-3">
              <View className="flex-row items-baseline justify-center gap-2">
                <TextInput
                  accessibilityLabel={`Amount in ${unit}`}
                  className="min-w-[60px] font-display text-[52px] leading-[60px] text-foreground"
                  inputMode="decimal"
                  keyboardType="decimal-pad"
                  maxLength={12}
                  onChangeText={setText}
                  placeholder="0"
                  placeholderTextColor={mutedColor}
                  selectionColor={mutedColor}
                  style={{ fontVariant: ['tabular-nums'], letterSpacing: -1 }}
                  value={text}
                />
                <Text className="font-body-medium text-xl text-muted">{unit}</Text>
              </View>
              <Text className="font-body text-sm text-muted">
                {portfolio.isSuccess ? `${fmtAmount(available)} ${unit} available` : ' '}
              </Text>
              <View className="flex-row flex-wrap justify-center gap-2">
                {presets().map((p) => (
                  <Pill
                    active={text !== '' && Math.abs(value - p.amount) < 1e-9}
                    key={p.label}
                    label={p.label}
                    onPress={() => setText(String(Math.floor(p.amount * 1e6) / 1e6))}
                  />
                ))}
              </View>
              {text !== '' && tooBig ? (
                <Text className="font-body-semibold text-sm text-danger">
                  {direction === 'out'
                    ? `You hold ${fmtAmount(tokenHeld)} ${o.symbol}.`
                    : native
                      ? `That’s more than you have. Alioth leaves ${SOL_RESERVE} SOL for network fees.`
                      : `You have ${fmtAmount(baseHeld)} ${base}.`}
                </Text>
              ) : null}
              {needsSol && (baseHeld > 0 || tokenHeld > 0) ? (
                <Text className="text-center font-body-semibold text-sm text-danger">
                  Network fees are paid in SOL. Add about {SOL_RESERVE} SOL to this wallet first.
                </Text>
              ) : null}
            </View>
            {valid && !needsSol ? <RealQuote quote={quote} side={direction === 'in' ? 'buy' : 'sell'} /> : null}
            {direction === 'in' && portfolio.isSuccess && available < (native ? 0.01 : 1) ? (
              health.data?.onrampConfigured ? (
                <Card className="gap-3" tone="surface">
                  <Text className="font-body text-[15px] leading-6 text-muted">
                    This wallet has no {base} to put to work yet. You can buy some with a card on Coinbase.
                  </Text>
                  <Button
                    icon="card-outline"
                    label={`Add ${base} with a card`}
                    onPress={() => router.push({ pathname: '/add-money', params: { asset: base } })}
                    size="md"
                    variant="secondary"
                  />
                </Card>
              ) : (
                <Card className="gap-3" tone="surface">
                  <Text className="font-body text-[15px] leading-6 text-muted">
                    This wallet has no {base} to put to work yet. Send some to it from an exchange or another wallet.
                  </Text>
                  <Button icon="arrow-down" label={`Receive ${base}`} onPress={() => router.push('/receive')} size="md" variant="secondary" />
                </Card>
              )
            ) : null}
          </View>
        )}

        <CoinGeckoAttribution />
      </ShellUiPage>

      <View className="bg-background px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
        {!address ? (
          <WalletUiConnectButton connect={wallet.connect}>Connect wallet to earn</WalletUiConnectButton>
        ) : isReal ? (
          <Button
            disabled={!quote.data || !valid || needsSol}
            label={
              swap.isPending
                ? 'Waiting for your wallet'
                : !valid
                  ? 'Enter an amount'
                  : direction === 'in'
                    ? `Start earning with ${fmtAmount(value)} ${base}`
                    : `Swap ${fmtAmount(value)} ${o.symbol} back to ${base}`
            }
            loading={swap.isPending}
            onPress={() => void run()}
          />
        ) : null}
      </View>
    </>
  )
}
