import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useToast } from 'heroui-native/toast'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { api, type OnrampSession } from '@/features/alioth/api'
import { useServerHealth } from '@/features/alioth/queries'
import { EmptyState, FindingRow, LoadingRows, Pill, SectionTitle } from '@/features/alioth/ui/common'
import { Button, Card, Segmented } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'

type Asset = 'USDC' | 'SOL'

const AMOUNTS = [25, 50, 100, 250]

const ASSETS = [
  { value: 'USDC' as const, label: 'USDC (dollars)', icon: 'cash-outline' as const },
  { value: 'SOL' as const, label: 'SOL', icon: 'flash-outline' as const },
]

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`

export function AddMoneyScreen({ initialAsset = 'USDC' }: { initialAsset?: Asset }) {
  const insets = useSafeAreaInsets()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const wallet = useMobileWallet()
  const health = useServerHealth()
  const [asset, setAsset] = useState<Asset>(initialAsset)
  const [amount, setAmount] = useState<number | null>(50)
  const address = wallet.account?.address

  const open = useMutation({
    mutationFn: async () => {
      if (!address) throw new Error('Connect a wallet first.')
      const session = await api<OnrampSession>('/v1/onramp/session', {
        method: 'POST',
        body: { wallet: address, asset, amountUsd: amount },
      })
      // A Chrome Custom Tab: Coinbase's own page, with its own address bar, on top of Alioth.
      await WebBrowser.openBrowserAsync(session.url, { showTitle: true, enableBarCollapsing: true })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['portfolio'] })
      toast.show({
        description: `If you completed the purchase, your ${asset} arrives in your wallet within a few minutes.`,
        label: 'Back from Coinbase',
        placement: 'bottom',
      })
    },
    onError: (error) => {
      toast.show({ description: formatError(error), label: 'Couldn’t open Coinbase', placement: 'bottom', variant: 'danger' })
    },
  })

  const page = (children: React.ReactNode) => (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Add money' }} />
      {children}
    </ShellUiPage>
  )

  if (health.isPending) return page(<LoadingRows rows={3} />)
  if (!health.data?.onrampConfigured) {
    return page(
      <EmptyState
        detail="Card purchases aren’t switched on for this server yet. You can still receive SOL or USDC from another wallet or an exchange."
        icon="card-outline"
        title="Not available yet"
      />,
    )
  }
  if (!address) {
    return page(
      <EmptyState
        action={<WalletUiConnectButton connect={wallet.connect} size="md" />}
        detail="Connect the wallet the money should go to."
        icon="card-outline"
        title="Connect your wallet"
      />,
    )
  }

  return (
    <View className="flex-1 bg-background">
      <ShellUiPage>
        <Stack.Screen options={{ title: 'Add money' }} />
        {health.data.onrampSandbox ? (
          <Card className="gap-1" tone="surface">
            <Text className="font-body-semibold text-foreground">Test mode</Text>
            <Text className="font-body text-sm leading-5 text-muted">
              Coinbase runs the whole purchase without charging your card, and no crypto is sent.
            </Text>
          </Card>
        ) : null}

        <View className="gap-3">
          <SectionTitle>What to buy</SectionTitle>
          <Segmented onChange={setAsset} options={ASSETS} value={asset} />
          <Text className="px-2 font-body text-sm leading-5 text-muted">
            {asset === 'USDC'
              ? 'A digital dollar: 1 USDC is meant to stay worth $1. Use it to buy tokens in Alioth.'
              : 'Solana’s own coin. Its price moves, and you need a little to pay network fees.'}
          </Text>
        </View>

        <View className="gap-3">
          <SectionTitle>How much</SectionTitle>
          <View className="flex-row flex-wrap gap-2">
            {AMOUNTS.map((a) => (
              <Pill active={amount === a} key={a} label={`$${a}`} onPress={() => setAmount(a)} />
            ))}
            <Pill active={amount === null} label="Choose on Coinbase" onPress={() => setAmount(null)} />
          </View>
        </View>

        <View className="gap-0">
          <SectionTitle>How it works</SectionTitle>
          <FindingRow
            detail="You pay on Coinbase’s own page, with a card, Apple Pay, Google Pay or your Coinbase account. Alioth never sees your payment details."
            level="info"
            title="Coinbase runs the purchase"
          />
          <FindingRow
            detail={`Coinbase sends the ${asset} on Solana straight to ${short(address)}, the wallet connected to Alioth. Alioth never holds it.`}
            level="ok"
            title="It goes to your wallet"
          />
          <FindingRow
            detail="Coinbase shows its fee and the amount you get before you pay. Alioth adds no fee."
            level="info"
            title="Fees are shown first"
          />
          <FindingRow
            detail="Coinbase may ask to verify your identity the first time. What you can pay with, and how much, depends on your country."
            level="info"
            title="Identity check"
          />
        </View>
      </ShellUiPage>

      <View className="bg-background px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
        <Button
          label={amount ? `Continue to Coinbase: $${amount} of ${asset}` : `Continue to Coinbase`}
          loading={open.isPending}
          onPress={() => open.mutate()}
        />
      </View>
    </View>
  )
}
