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

type Direction = 'in' | 'out'

export function EarnScreen() {
  const earn = useEarn()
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
      ) : earn.data.options[0] ? (
        <EarnOptionView option={earn.data.options[0]} />
      ) : null}
    </View>
  )
}

function EarnOptionView({ option: o }: { option: EarnOption }) {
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

  const holdings = portfolio.data?.holdings ?? []
  const solHeld = holdings.find((h) => h.native)?.amount ?? 0
  const tokenHeld = holdings.find((h) => h.address === o.mint)?.amount ?? 0
  const available = direction === 'in' ? Math.max(0, solHeld - SOL_RESERVE) : tokenHeld
  const unit = direction === 'in' ? o.base.symbol : o.symbol
  const value = Number(text.replace(',', '.'))
  const tooSmall = !Number.isFinite(value) || value < 0.001
  const tooBig = portfolio.isSuccess && value > available + 1e-9
  const valid = !tooSmall && !tooBig

  const quoteParams = useMemo(() => {
    if (!isReal || !valid) return null
    const decimals = direction === 'in' ? 9 : o.decimals
    return {
      inputMint: direction === 'in' ? SOL_MINT : o.mint,
      outputMint: direction === 'in' ? o.mint : SOL_MINT,
      amount: BigInt(Math.floor(value * 10 ** decimals)),
      wallet: address,
    }
  }, [isReal, valid, direction, o.mint, o.decimals, value, address])
  const quote = useQuote(quoteParams)

  function presets(): { label: string; amount: number }[] {
    if (direction === 'in') return [0.1, 0.5, 1].map((a) => ({ label: `${a} SOL`, amount: a })).concat([{ label: 'Max', amount: available }])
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
                more {o.base.symbol} over the last {o.earned.days >= 360 ? '12 months' : `${o.earned.days} days`}
              </Text>
            </View>
          ) : null}
          <Text className="font-body text-sm leading-5 text-muted">
            {o.valueInBase ? `1 ${o.symbol} is worth ${o.valueInBase.toFixed(4)} ${o.base.symbol} today. ` : ''}
            Measured from CoinGecko prices. Past results, not a promise.
          </Text>
        </Card>

        {isReal && address && tokenHeld > 0 ? (
          <Card className="gap-1" tone="surface">
            <Text className="font-body text-sm text-muted">You hold</Text>
            <Text className="font-body-semibold text-xl text-foreground">
              {fmtAmount(tokenHeld)} {o.symbol}
            </Text>
            <Text className="font-body text-sm text-muted">
              {o.valueInBase ? `about ${fmtAmount(tokenHeld * o.valueInBase)} ${o.base.symbol}, ` : ''}
              {usd(o.priceUsd ? tokenHeld * o.priceUsd : null)}
            </Text>
          </Card>
        ) : null}

        <View className="gap-2">
          <SectionTitle>How it earns</SectionTitle>
          <Text className="font-body text-[15px] leading-6 text-muted">
            Solana pays validators for securing the network. {o.provider} stakes the {o.base.symbol} it receives across many
            validators and passes the rewards on. Instead of sending you payments, each {o.symbol} becomes worth a little more{' '}
            {o.base.symbol} every few days.
          </Text>
        </View>

        <View className="gap-0">
          <SectionTitle>What to know</SectionTitle>
          <FindingRow
            detail={`${o.symbol} grows in ${o.base.symbol}. Its dollar value still rises and falls with ${o.base.symbol}’s price.`}
            level="info"
            title="The dollar value still moves"
          />
          <FindingRow
            detail={`You can swap back to ${o.base.symbol} at any time. Each swap has a small trading cost, shown before you approve it.`}
            level="info"
            title="No lock-up"
          />
          <FindingRow
            detail={`Your ${o.base.symbol} sits in ${o.provider}’s stake pool program. A bug in it, or penalties on its validators, could lose some of it.`}
            level="warn"
            title="Smart-contract risk"
          />
          {check.data ? (
            <FindingRow detail={check.data.headline} level={checkLevel} title="Alioth’s check of the token" />
          ) : null}
        </View>

        {!address ? null : !isReal ? (
          <Card className="gap-3" tone="surface">
            <Text className="font-body-semibold text-lg text-foreground">Try it first with practice money</Text>
            <Text className="font-body text-[15px] leading-6 text-muted">
              Buy {o.symbol} in practice mode at its live price and watch it in your practice portfolio. Earning for real needs{' '}
              {o.base.symbol} on Solana mainnet.
            </Text>
            <View className="flex-row gap-3">
              <Button
                className="flex-1"
                label={`Practice buy`}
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
                { value: 'out' as const, label: `Back to ${o.base.symbol}`, icon: 'arrow-undo-outline' as const },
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
                  {direction === 'in'
                    ? `That’s more than you have. Alioth leaves ${SOL_RESERVE} SOL for network fees.`
                    : `You hold ${fmtAmount(tokenHeld)} ${o.symbol}.`}
                </Text>
              ) : null}
            </View>
            {valid ? <RealQuote quote={quote} side={direction === 'in' ? 'buy' : 'sell'} /> : null}
            {direction === 'in' && portfolio.isSuccess && available < 0.01 ? (
              health.data?.onrampConfigured ? (
                <Card className="gap-3" tone="surface">
                  <Text className="font-body text-[15px] leading-6 text-muted">
                    This wallet has no SOL to put to work yet. You can buy some with a card on Coinbase.
                  </Text>
                  <Button icon="card-outline" label="Add SOL with a card" onPress={() => router.push('/add-money')} size="md" variant="secondary" />
                </Card>
              ) : (
                <Card className="gap-3" tone="surface">
                  <Text className="font-body text-[15px] leading-6 text-muted">
                    This wallet has no SOL to put to work yet. Send some to it from an exchange or another wallet.
                  </Text>
                  <Button icon="arrow-down" label="Receive SOL" onPress={() => router.push('/receive')} size="md" variant="secondary" />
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
            disabled={!quote.data || !valid}
            label={
              swap.isPending
                ? 'Waiting for your wallet'
                : !valid
                  ? 'Enter an amount'
                  : direction === 'in'
                    ? `Start earning with ${fmtAmount(value)} SOL`
                    : `Swap ${fmtAmount(value)} ${o.symbol} back to SOL`
            }
            loading={swap.isPending}
            onPress={() => void run()}
          />
        ) : null}
      </View>
    </>
  )
}
