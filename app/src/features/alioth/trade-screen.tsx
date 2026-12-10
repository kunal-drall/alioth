import { Stack, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useToast } from 'heroui-native/toast'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import { useMemo, useState, type ReactNode } from 'react'
import { Text, TextInput, View } from 'react-native'

import { DEVNET_CLUSTER_ID, MAINNET_CLUSTER_ID, USDC_DECIMALS, USDC_MINT } from '@/features/alioth/config'
import { amount as fmtAmount, pct, price, usd } from '@/features/alioth/format'
import { useToken } from '@/features/alioth/queries'
import { CoinGeckoAttribution, ErrorState, Pill } from '@/features/alioth/ui/common'
import { usePracticeTrade, useQuote, useRealSwap } from '@/features/alioth/use-trade'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'

const PRESETS = [10, 25, 50, 100]

export function TradeScreen({ address, side }: { address: string; side: 'buy' | 'sell' }) {
  const router = useRouter()
  const { toast } = useToast()
  const wallet = useMobileWallet()
  const { cluster, setCluster } = useAppCluster()
  const token = useToken(address)
  const [usdText, setUsdText] = useState('25')
  const isReal = cluster.id === MAINNET_CLUSTER_ID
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

  function switchMode(real: boolean) {
    setCluster((real ? MAINNET_CLUSTER_ID : DEVNET_CLUSTER_ID) as SolanaClusterId)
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
    <ShellUiPage>
      <Stack.Screen options={{ title: `${verb} ${t?.symbol ?? ''}` }} />

      <View className="flex-row gap-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-900">
        <ModeTab active={!isReal} label="Practice" onPress={() => switchMode(false)} />
        <ModeTab active={isReal} label="Real money" onPress={() => switchMode(true)} />
      </View>
      <Text className="text-sm text-neutral-500">
        {isReal
          ? `Mainnet. Uses ${side === 'buy' ? 'USDC' : (t?.symbol ?? 'tokens')} in your wallet. You approve every trade in your wallet.`
          : 'Devnet paper trade at the live CoinGecko price. Alioth pays the network fee, so no SOL is needed.'}
      </Text>

      <View className="gap-3">
        <Text className="text-sm font-medium text-neutral-500">Amount (USD)</Text>
        <View className="flex-row items-center gap-1 rounded-2xl bg-neutral-100 px-4 dark:bg-neutral-900">
          <Text className="text-3xl font-bold text-neutral-400">$</Text>
          <TextInput
            accessibilityLabel="Amount in US dollars"
            className="flex-1 py-3 text-3xl font-bold text-neutral-900 dark:text-neutral-50"
            inputMode="decimal"
            keyboardType="decimal-pad"
            onChangeText={setUsdText}
            value={usdText}
          />
        </View>
        <View className="flex-row gap-2">
          {PRESETS.map((p) => (
            <Pill active={usdAmount === p} key={p} label={`$${p}`} onPress={() => setUsdText(String(p))} />
          ))}
        </View>
        {!validAmount ? <Text className="text-sm text-rose-500">Enter between $1 and $10,000.</Text> : null}
      </View>

      {!wallet.account ? (
        <WalletUiConnectButton connect={wallet.connect} size="lg">
          Connect wallet to trade
        </WalletUiConnectButton>
      ) : isReal ? (
        <RealQuote quote={quote} side={side} />
      ) : (
        <Card className="gap-2 p-4">
          <Row label={`${verb} at CoinGecko price`} value={price(t?.priceUsd)} />
          <Row
            label={`You ${side === 'buy' ? 'get' : 'sell'}`}
            value={t?.priceUsd && validAmount ? `${fmtAmount(usdAmount / t.priceUsd)} ${t.symbol}` : '—'}
          />
          <Row label="Alioth fee" value="$0.00" />
          <Row label="Network fee" value="Paid by Alioth" />
          <Text className="pt-1 text-xs text-neutral-500">
            Recorded onchain as a signed memo on devnet. Your practice portfolio is rebuilt from these memos.
          </Text>
        </Card>
      )}

      {wallet.account ? (
        isReal ? (
          <Button isDisabled={!quote.data || swap.isPending || !validAmount} onPress={() => void runReal()} size="lg">
            {swap.isPending ? 'Waiting for wallet…' : `${verb} ${usd(usdAmount)} of ${t?.symbol ?? ''}`}
          </Button>
        ) : (
          <Button isDisabled={!t || practice.isPending || !validAmount} onPress={() => void runPractice()} size="lg">
            {practice.isPending ? 'Waiting for wallet…' : `Practice ${verb.toLowerCase()} ${usd(usdAmount)}`}
          </Button>
        )
      ) : null}

      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

function ModeTab({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Button className="flex-1" onPress={onPress} size="sm" variant={active ? 'primary' : 'ghost'}>
      {label}
    </Button>
  )
}

function Row({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <View className="flex-row items-start justify-between gap-3 py-1">
      <View className="flex-1">
        <Text className="text-neutral-600 dark:text-neutral-300">{label}</Text>
        {hint ? <Text className="text-xs text-neutral-500">{hint}</Text> : null}
      </View>
      {typeof value === 'string' ? (
        <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{value}</Text>
      ) : (
        value
      )}
    </View>
  )
}

function RealQuote({ quote, side }: { quote: ReturnType<typeof useQuote>; side: 'buy' | 'sell' }) {
  if (quote.isPending && quote.fetchStatus === 'idle') return null
  if (quote.isPending) return <Text className="text-neutral-500">Finding the best route…</Text>
  if (quote.isError) return <ErrorState error={quote.error} onRetry={() => void quote.refetch()} />
  const q = quote.data
  const c = q.costs
  return (
    <Card className="gap-1 p-4">
      <Row label="You pay" value={`${fmtAmount(q.input.amount)} ${q.input.symbol}`} />
      <Row label="You get (estimated)" value={`${fmtAmount(q.output.amount)} ${q.output.symbol}`} />
      <Row
        label="At least"
        hint={`${(q.slippageBps / 100).toFixed(1)}% slippage limit`}
        value={`${fmtAmount(q.output.minAmount)} ${q.output.symbol}`}
      />
      <View className="my-2 h-px bg-neutral-200 dark:bg-neutral-800" />
      <Row
        hint="Pool fees, price impact and spread vs the CoinGecko price"
        label="Trading cost"
        value={`${usd(c.executionCostUsd)} (${pct(c.executionCostPct, { sign: false })})`}
      />
      <Row label={`Alioth fee (${(c.aliothFeeBps / 100).toFixed(2)}%)`} value={usd(c.aliothFeeUsd)} />
      <Row label="Network fee" value={`up to ${usd(c.networkFeeMaxUsd)}`} />
      {c.tokenAccountDepositUsd ? (
        <Row
          hint={c.tokenAccountDepositNote ?? undefined}
          label="Account deposit (refundable)"
          value={usd(c.tokenAccountDepositUsd)}
        />
      ) : null}
      <View className="my-2 h-px bg-neutral-200 dark:bg-neutral-800" />
      <Row label="Total cost, at most" value={usd(c.totalMaxUsd)} />
      <Text className="pt-1 text-xs text-neutral-500">
        Route: {q.route.join(' → ') || 'Jupiter'} · {side === 'buy' ? 'Paid in USDC' : 'Paid out in USDC'} · refreshes
        every 20s
      </Text>
    </Card>
  )
}
