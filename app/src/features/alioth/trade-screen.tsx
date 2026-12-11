import { Stack, useRouter } from 'expo-router'
import { useToast } from 'heroui-native/toast'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import { useMemo, useState } from 'react'
import { ActivityIndicator, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DEVNET_CLUSTER_ID, MAINNET_CLUSTER_ID, USDC_DECIMALS, USDC_MINT } from '@/features/alioth/config'
import { amount as fmtAmount, isBaseToken, pct, price, usd } from '@/features/alioth/format'
import { useToken } from '@/features/alioth/queries'
import { CoinGeckoAttribution, ErrorState, Pill, TokenAvatar } from '@/features/alioth/ui/common'
import { Button, Card, Divider, LineItem, Segmented } from '@/features/alioth/ui/kit'
import { usePracticeTrade, useQuote, useRealSwap } from '@/features/alioth/use-trade'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'

const PRESETS = [10, 25, 50, 100]

type Mode = 'practice' | 'real'

const MODES = [
  { value: 'practice' as const, label: 'Practice', icon: 'school-outline' as const },
  { value: 'real' as const, label: 'Real money', icon: 'flash-outline' as const },
]

export function TradeScreen({ address, side }: { address: string; side: 'buy' | 'sell' }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { mutedColor } = useTheme()
  const { toast } = useToast()
  const wallet = useMobileWallet()
  const { cluster, setCluster } = useAppCluster()
  const token = useToken(address)
  const [usdText, setUsdText] = useState('25')
  // Base tokens are practice-only for now, whatever network the app is set to.
  const onBase = isBaseToken(address)
  const isReal = !onBase && cluster.id === MAINNET_CLUSTER_ID
  const practice = usePracticeTrade()
  const swap = useRealSwap()

  const t = token.data?.token
  const usdAmount = Number(usdText.replace(',', '.'))
  const validAmount = Number.isFinite(usdAmount) && usdAmount >= 1 && usdAmount <= 10_000

  // Real mode: buy = USDC -> token, sell = token -> USDC. Amounts in each token's smallest unit.
  const quoteParams = useMemo(() => {
    if (!isReal || !validAmount || !t || t.decimals === null || !t.priceUsd) return null
    if (side === 'buy') {
      return {
        inputMint: USDC_MINT,
        outputMint: address,
        amount: BigInt(Math.round(usdAmount * 10 ** USDC_DECIMALS)),
        wallet: wallet.account?.address,
      }
    }
    const units = Math.floor((usdAmount / t.priceUsd) * 10 ** t.decimals)
    return { inputMint: address, outputMint: USDC_MINT, amount: BigInt(units), wallet: wallet.account?.address }
  }, [isReal, validAmount, t, side, address, usdAmount, wallet.account?.address])
  const quote = useQuote(quoteParams)

  function switchMode(mode: Mode) {
    setCluster((mode === 'real' ? MAINNET_CLUSTER_ID : DEVNET_CLUSTER_ID) as SolanaClusterId)
  }

  async function runPractice() {
    try {
      const { order, result } = await practice.mutateAsync({ mint: address, side, usdAmount })
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.replace({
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
      toast.show({
        description: formatError(error),
        label: 'Practice trade not sent',
        placement: 'bottom',
        variant: 'danger',
      })
    }
  }

  async function runReal() {
    if (!quote.data) return
    try {
      const res = await swap.mutateAsync(quote.data.quoteId)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.replace({
        pathname: '/receipt',
        params: { mode: 'real', signature: res.signature, quoteId: res.quoteId, wallet: res.wallet },
      })
    } catch (error) {
      toast.show({ description: formatError(error), label: 'Swap not sent', placement: 'bottom', variant: 'danger' })
    }
  }

  const verb = side === 'buy' ? 'Buy' : 'Sell'
  if (token.isError) {
    return (
      <ShellUiPage>
        <ErrorState error={token.error} onRetry={() => void token.refetch()} />
      </ShellUiPage>
    )
  }

  return (
    <View className="flex-1 bg-background">
      <ShellUiPage>
        <Stack.Screen options={{ title: `${verb} ${t?.symbol ?? ''}` }} />

        <View className="gap-2">
          {onBase ? null : <Segmented onChange={switchMode} options={MODES} value={isReal ? 'real' : 'practice'} />}
          <Text className="px-2 font-body text-sm leading-5 text-muted">
            {onBase
              ? 'Base tokens are practice-only for now: a paper trade at the live CoinGecko price, recorded on Solana devnet. Alioth pays the network fee. Real trades on Base are coming.'
              : isReal
              ? `Solana mainnet. Uses the ${side === 'buy' ? 'USDC' : (t?.symbol ?? 'tokens')} in your wallet, and you approve every trade in your wallet.`
              : 'A paper trade on devnet at the live CoinGecko price. Alioth pays the network fee, so you need no SOL.'}
          </Text>
        </View>

        <View className="items-center gap-4 py-6">
          <View className="flex-row items-center gap-2">
            {t ? <TokenAvatar size={26} symbol={t.symbol} uri={t.image} /> : null}
            <Text className="font-body-medium text-sm text-muted">
              {verb} {t?.symbol ?? ''} with
            </Text>
          </View>
          <View className="flex-row items-center justify-center">
            <Text className="font-display text-[68px] leading-[76px]" style={{ color: mutedColor }}>
              $
            </Text>
            <TextInput
              accessibilityLabel="Amount in US dollars"
              className="min-w-[80px] font-display text-[68px] leading-[76px] text-foreground"
              inputMode="decimal"
              keyboardType="decimal-pad"
              maxLength={8}
              onChangeText={setUsdText}
              selectionColor={mutedColor}
              style={{ fontVariant: ['tabular-nums'], letterSpacing: -1 }}
              value={usdText}
            />
          </View>
          <View className="flex-row gap-2">
            {PRESETS.map((p) => (
              <Pill active={usdAmount === p} key={p} label={`$${p}`} onPress={() => setUsdText(String(p))} />
            ))}
          </View>
          {!validAmount ? (
            <Text className="font-body-semibold text-sm text-danger">Enter an amount from $1 to $10,000.</Text>
          ) : null}
        </View>

        {!wallet.account ? null : isReal ? (
          <RealQuote quote={quote} side={side} />
        ) : (
          <Card className="gap-0 py-3" tone="surface">
            <LineItem label={`${verb} at the CoinGecko price`} value={price(t?.priceUsd)} />
            <LineItem
              label={side === 'buy' ? 'You get' : 'You sell'}
              value={t?.priceUsd && validAmount ? `${fmtAmount(usdAmount / t.priceUsd)} ${t.symbol}` : '—'}
            />
            <LineItem label="Alioth fee" value="$0.00" />
            <LineItem label="Network fee" value="Paid by Alioth" />
            <Divider className="my-1" />
            <Text className="pt-2 font-body text-xs leading-[18px] text-muted">
              Recorded on devnet as a memo that your wallet signs. Your practice portfolio is rebuilt from these memos.
            </Text>
          </Card>
        )}

        <CoinGeckoAttribution />
      </ShellUiPage>

      <View className="bg-background px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
        {!wallet.account ? (
          <WalletUiConnectButton connect={wallet.connect}>Connect wallet to trade</WalletUiConnectButton>
        ) : isReal ? (
          <Button
            disabled={!quote.data || !validAmount}
            label={swap.isPending ? 'Waiting for your wallet' : `${verb} ${usd(usdAmount)} of ${t?.symbol ?? ''}`}
            loading={swap.isPending}
            onPress={() => void runReal()}
          />
        ) : (
          <Button
            disabled={!t || !validAmount}
            label={`Practice ${verb.toLowerCase()} ${usd(usdAmount)}`}
            loading={practice.isPending}
            onPress={() => void runPractice()}
          />
        )}
      </View>
    </View>
  )
}

export function RealQuote({ quote, side }: { quote: ReturnType<typeof useQuote>; side: 'buy' | 'sell' }) {
  const { mutedColor } = useTheme()
  if (quote.isPending && quote.fetchStatus === 'idle') return null
  if (quote.isPending) {
    return (
      <Card className="flex-row items-center gap-3" tone="surface">
        <ActivityIndicator color={mutedColor} />
        <Text className="font-body text-muted">Finding the best route</Text>
      </Card>
    )
  }
  if (quote.isError) return <ErrorState error={quote.error} onRetry={() => void quote.refetch()} />
  const q = quote.data
  const c = q.costs
  return (
    <Card className="gap-0 py-3" tone="surface">
      <LineItem label="You pay" value={`${fmtAmount(q.input.amount)} ${q.input.symbol}`} />
      <LineItem label="You get, estimated" value={`${fmtAmount(q.output.amount)} ${q.output.symbol}`} />
      <LineItem
        hint={`Your ${(q.slippageBps / 100).toFixed(1)}% slippage limit`}
        label="You get at least"
        value={`${fmtAmount(q.output.minAmount)} ${q.output.symbol}`}
      />
      <Divider className="my-1" />
      <LineItem
        hint="Pool fees, price impact and spread, compared with the CoinGecko price"
        label="Trading cost"
        value={`${usd(c.executionCostUsd)} (${pct(c.executionCostPct, { sign: false })})`}
      />
      <LineItem label={`Alioth fee, ${(c.aliothFeeBps / 100).toFixed(2)}%`} value={usd(c.aliothFeeUsd)} />
      <LineItem label="Network fee" value={`up to ${usd(c.networkFeeMaxUsd)}`} />
      {c.tokenAccountDepositUsd ? (
        <LineItem
          hint={c.tokenAccountDepositNote ?? undefined}
          label="Account deposit, refundable"
          value={usd(c.tokenAccountDepositUsd)}
        />
      ) : null}
      <Divider className="my-1" />
      <LineItem label="Total cost, at most" strong value={usd(c.totalMaxUsd)} />
      <Text className="pt-2 font-body text-xs leading-[18px] text-muted">
        Routed by Jupiter through {q.route.join(', ') || 'the best pools'}. {side === 'buy' ? `Paid in ${q.input.symbol}` : `Paid out in ${q.output.symbol}`}. The
        quote refreshes every 20 seconds.
      </Text>
    </Card>
  )
}
