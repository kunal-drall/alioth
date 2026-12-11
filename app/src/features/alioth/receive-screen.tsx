import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { Stack, useRouter } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Share, Text, View } from 'react-native'

import { useServerHealth } from '@/features/alioth/queries'
import { EmptyState, FindingRow } from '@/features/alioth/ui/common'
import { Button, Card } from '@/features/alioth/ui/kit'
import { QrCode } from '@/features/alioth/ui/qr-code'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function ReceiveScreen() {
  const wallet = useMobileWallet()
  if (!wallet.account) {
    return (
      <ShellUiPage>
        <Stack.Screen options={{ title: 'Receive' }} />
        <EmptyState
          action={<WalletUiConnectButton connect={wallet.connect} size="md" />}
          detail="Connect your wallet to see the address people and exchanges send to."
          icon="arrow-down-circle-outline"
          title="Connect your wallet"
        />
      </ShellUiPage>
    )
  }
  return <ReceiveAddress address={wallet.account.address} />
}

function ReceiveAddress({ address }: { address: Parameters<typeof useGetPrimarySkrDomain>[0] }) {
  const router = useRouter()
  const { data: skrName } = useGetPrimarySkrDomain(address)
  const health = useServerHealth()
  const [copied, setCopied] = useState(false)

  async function copy() {
    await Clipboard.setStringAsync(address)
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    setCopied(true)
    setTimeout(() => setCopied(false), 2_000)
  }

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Receive' }} />
      <Card className="items-center gap-5 py-7" tone="surface">
        <View className="overflow-hidden rounded-2xl">
          <QrCode value={address} />
        </View>
        <View className="items-center gap-1.5 px-2">
          {skrName ? <Text className="font-body-semibold text-lg text-foreground">{skrName}</Text> : null}
          <Text className="text-center font-body text-[15px] leading-6 text-foreground" selectable style={{ fontVariant: ['tabular-nums'] }}>
            {address}
          </Text>
        </View>
        <View className="w-full flex-row gap-3">
          <Button
            className="flex-1"
            icon={copied ? 'checkmark' : 'copy-outline'}
            label={copied ? 'Copied' : 'Copy address'}
            onPress={() => void copy()}
            size="md"
          />
          <Button
            className="flex-1"
            icon="share-outline"
            label="Share"
            onPress={() => void Share.share({ message: address })}
            size="md"
            variant="secondary"
          />
        </View>
      </Card>

      <View className="gap-3">
        <FindingRow
          detail="This address is on the Solana network. Send SOL, USDC or any Solana token to it."
          level="info"
          title="Solana tokens only"
        />
        <FindingRow
          detail="When you withdraw from an exchange, pick Solana as the network. Coins sent from Ethereum, Base or Tron to this address can be lost."
          level="warn"
          title="Choose the Solana network"
        />
        {skrName ? (
          <FindingRow
            detail={`Friends with a Seeker can send to ${skrName} instead of the long address.`}
            level="info"
            title="Your .skr name works too"
          />
        ) : null}
      </View>

      {health.data?.onrampConfigured ? (
        <Card className="gap-3" tone="surface">
          <Text className="font-body-semibold text-lg text-foreground">No crypto yet?</Text>
          <Text className="font-body text-[15px] leading-6 text-muted">
            Buy USDC or SOL with a card on Coinbase. It arrives at this address.
          </Text>
          <Button icon="card-outline" label="Add money with a card" onPress={() => router.push('/add-money')} size="md" />
        </Card>
      ) : null}
    </ShellUiPage>
  )
}
