import { resolveSkrDomain } from '@solana-mobile/skr-domain'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import { Stack, useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Text, TextInput, View } from 'react-native'

import type { TransferPlan, WalletPortfolio } from '@/features/alioth/api'
import { MAINNET_CLUSTER_ID } from '@/features/alioth/config'
import { amount as fmtAmount, shortAddress, usd } from '@/features/alioth/format'
import { useWalletPortfolio } from '@/features/alioth/queries'
import { CoinGeckoAttribution, EmptyState, ErrorState, FindingRow, LoadingRows, Pill, SectionTitle } from '@/features/alioth/ui/common'
import { Button, Card, Divider, LineItem } from '@/features/alioth/ui/kit'
import { useBuildTransfer, useSendTransfer } from '@/features/alioth/use-trade'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'

type Holding = WalletPortfolio['holdings'][number]
const NATIVE = 'native'
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
// Keep enough SOL to pay this transfer's fee and leave the wallet usable.
const SOL_RESERVE = 0.002

const mintOf = (h: Holding) => (h.native ? NATIVE : h.address)

/** Rounds down to 9 significant digits, so "Max" never asks for more than the wallet holds. */
function floorDigits(x: number, digits = 9) {
  if (!(x > 0)) return 0
  const scale = 10 ** (digits - Math.ceil(Math.log10(x)))
  return Math.floor(x * scale) / scale
}

/** A wallet address, or a .skr name resolved on mainnet. */
async function resolveRecipient(input: string): Promise<{ address: string; name: string | null }> {
  const text = input.trim()
  if (ADDRESS.test(text)) return { address: text, name: null }
  if (/^[a-z0-9-]+(\.skr)?$/i.test(text)) {
    const found = await resolveSkrDomain(mainnetRpc, text).catch(() => null)
    if (found) return { address: found.owner, name: text.toLowerCase().endsWith('.skr') ? text.toLowerCase() : `${text.toLowerCase()}.skr` }
    throw new Error(`No one owns the name ${text}. Check the spelling, or paste their wallet address.`)
  }
  throw new Error('Enter a Solana wallet address or a .skr name.')
}

export function SendScreen({ mint }: { mint?: string }) {
  const wallet = useMobileWallet()
  const { cluster, setCluster } = useAppCluster()
  const portfolio = useWalletPortfolio(wallet.account?.address)
  const router = useRouter()

  if (!wallet.account) {
    return (
      <Page>
        <EmptyState
          action={<WalletUiConnectButton connect={wallet.connect} size="md" />}
          detail="Connect your wallet to send SOL, USDC or any token you hold."
          icon="arrow-up-circle-outline"
          title="Connect your wallet"
        />
      </Page>
    )
  }
  if (cluster.id !== MAINNET_CLUSTER_ID) {
    return (
      <Page>
        <Card className="gap-3" tone="surface">
          <Text className="font-body-semibold text-lg text-foreground">Sending uses real money</Text>
          <Text className="font-body text-[15px] leading-6 text-muted">
            Practice mode runs on Solana devnet, where tokens have no value. Switch to real mode to send from your wallet on mainnet.
          </Text>
          <Button label="Switch to real mode" onPress={() => setCluster(MAINNET_CLUSTER_ID as SolanaClusterId)} size="md" />
        </Card>
      </Page>
    )
  }
  if (portfolio.isPending) return <Page><LoadingRows rows={3} /></Page>
  if (portfolio.isError) return <Page><ErrorState error={portfolio.error} onRetry={() => void portfolio.refetch()} /></Page>
  const holdings = portfolio.data.holdings.filter((h) => h.amount > 0)
  if (holdings.length === 0) {
    return (
      <Page>
        <EmptyState
          action={<Button icon="arrow-down" label="Receive" onPress={() => router.replace('/receive')} size="md" />}
          detail="This wallet holds nothing on Solana mainnet yet. Receive some SOL or USDC first."
          icon="wallet-outline"
          title="Nothing to send"
        />
      </Page>
    )
  }
  return <SendForm holdings={holdings} initialMint={mint} />
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Send' }} />
      {children}
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

function SendForm({ holdings, initialMint }: { holdings: Holding[]; initialMint?: string }) {
  const router = useRouter()
  const { mutedColor } = useTheme()
  const build = useBuildTransfer()
  const send = useSendTransfer()
  const usdc = holdings.find((h) => h.symbol === 'USDC')
  const [selected, setSelected] = useState<Holding>(
    holdings.find((h) => mintOf(h) === initialMint || h.address === initialMint) ?? usdc ?? holdings[0]!,
  )
  const [to, setTo] = useState('')
  const [amountText, setAmountText] = useState('')
  const [plan, setPlan] = useState<(TransferPlan & { name: string | null }) | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [signature, setSignature] = useState<string | null>(null)

  const value = Number(amountText.replace(',', '.'))
  const valueUsd = selected.priceUsd && Number.isFinite(value) ? value * selected.priceUsd : null
  const max = selected.native ? Math.max(0, selected.amount - SOL_RESERVE) : selected.amount

  function edit(fn: () => void) {
    fn()
    setPlan(null)
    setError(null)
  }

  async function review() {
    setError(null)
    try {
      const recipient = await resolveRecipient(to)
      const p = await build.mutateAsync({ to: recipient.address, mint: mintOf(selected), amount: amountText.replace(',', '.').trim() })
      setPlan({ ...p, name: recipient.name })
    } catch (e) {
      setError(formatError(e))
    }
  }

  async function confirm() {
    if (!plan) return
    setError(null)
    try {
      const sig = await send.mutateAsync(plan)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setSignature(sig)
    } catch (e) {
      setError(formatError(e))
      // The reviewed transaction may have expired while the wallet was open: build a fresh one on the next try.
      setPlan(null)
    }
  }

  if (signature && plan) {
    return (
      <Page>
        <Card className="gap-3" tone="glow">
          <Text className="font-body-semibold text-2xl text-foreground" style={{ letterSpacing: -0.6 }}>
            Sent
          </Text>
          <Text className="font-body text-[15px] leading-6 text-foreground">
            {plan.summary.amount} {plan.summary.symbol} is on its way to {plan.name ?? shortAddress(plan.summary.to)}. Solana usually confirms in a few
            seconds.
          </Text>
        </Card>
        <View className="flex-row gap-3">
          <Button
            className="flex-1"
            icon="open-outline"
            label="View on Solscan"
            onPress={() => void Linking.openURL(`https://solscan.io/tx/${signature}`)}
            size="md"
            variant="secondary"
          />
          <Button className="flex-1" label="Done" onPress={() => router.back()} size="md" />
        </View>
      </Page>
    )
  }

  return (
    <Page>
      <View className="gap-3">
        <SectionTitle>Token</SectionTitle>
        <View className="flex-row flex-wrap gap-2">
          {holdings.map((h) => (
            <Pill
              active={mintOf(h) === mintOf(selected)}
              key={mintOf(h)}
              label={`${h.symbol} · ${fmtAmount(h.amount)}`}
              onPress={() => edit(() => setSelected(h))}
            />
          ))}
        </View>
      </View>

      <View className="gap-3">
        <SectionTitle>To</SectionTitle>
        <TextInput
          accessibilityLabel="Recipient wallet address or .skr name"
          autoCapitalize="none"
          autoCorrect={false}
          className="rounded-2xl border border-border bg-surface px-4 py-3.5 font-body text-[15px] text-foreground"
          onChangeText={(t) => edit(() => setTo(t))}
          placeholder="Wallet address or name.skr"
          placeholderTextColor={mutedColor}
          selectionColor={mutedColor}
          value={to}
        />
      </View>

      <View className="gap-3">
        <SectionTitle
          right={
            <Text className="font-body-medium text-sm text-muted" onPress={() => edit(() => setAmountText(String(floorDigits(max))))}>
              Max {fmtAmount(max)}
            </Text>
          }
        >
          Amount
        </SectionTitle>
        <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-surface px-4">
          <TextInput
            accessibilityLabel={`Amount of ${selected.symbol}`}
            className="flex-1 py-3.5 font-body-medium text-xl text-foreground"
            inputMode="decimal"
            keyboardType="decimal-pad"
            maxLength={24}
            onChangeText={(t) => edit(() => setAmountText(t))}
            placeholder="0"
            placeholderTextColor={mutedColor}
            selectionColor={mutedColor}
            style={{ fontVariant: ['tabular-nums'] }}
            value={amountText}
          />
          <Text className="font-body-medium text-base text-muted">{selected.symbol}</Text>
        </View>
        {valueUsd !== null && value > 0 ? <Text className="font-body text-sm text-muted">About {usd(valueUsd)}</Text> : null}
      </View>

      {plan ? (
        <Card className="gap-1" tone="surface">
          <Text className="pb-1 font-body-semibold text-lg text-foreground">Check before you send</Text>
          <LineItem label="You send" strong value={`${plan.summary.amount} ${plan.summary.symbol}`} />
          <LineItem
            hint={plan.name ? plan.summary.to : undefined}
            label="To"
            value={plan.name ?? shortAddress(plan.summary.to)}
          />
          <LineItem label="Network fee" value={`${plan.summary.networkFeeSol} SOL`} />
          {plan.summary.createsAccount ? (
            <LineItem
              hint="They have never held this token, so their wallet needs a token account. You get nothing back, but they can close it later to reclaim it."
              label="Account deposit"
              value={`${plan.summary.accountDepositSol} SOL`}
            />
          ) : null}
          <Divider className="my-2" />
          <Text className="font-body text-sm leading-5 text-muted">
            Transfers on Solana can’t be reversed. Your wallet shows the same details before you approve.
          </Text>
        </Card>
      ) : null}
      {plan?.summary.notes.map((n) => <FindingRow detail={n} key={n} level="warn" title="About this token" />)}
      {error ? <FindingRow detail={error} level="risk" title="Can’t send yet" /> : null}

      {plan ? (
        <Button icon="arrow-up" label={`Send ${plan.summary.amount} ${plan.summary.symbol}`} loading={send.isPending} onPress={() => void confirm()} />
      ) : (
        <Button
          disabled={!to.trim() || !(value > 0)}
          label="Review"
          loading={build.isPending}
          onPress={() => void review()}
        />
      )}
    </Page>
  )
}
