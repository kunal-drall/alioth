import Ionicons from '@expo/vector-icons/Ionicons'
import { Account } from '@wallet-ui/react-native-kit'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { Card, IconButton, Sparkle } from '@/features/alioth/ui/kit'

import { PALETTE } from '@/features/shell/data-access/use-theme'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_DISCONNECT_TOAST_ID = 'wallet-disconnect-error'

export function WalletFeatureAccount({ account, disconnect }: { account: Account; disconnect: () => Promise<void> }) {
  const label = account.label ?? 'Mobile wallet'
  const { toast } = useToast()
  const [isDisconnecting, setIsDisconnecting] = useState(false)
  const { data: skrDomain } = useGetPrimarySkrDomain(account.address)
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(account.address)

  async function handleDisconnect() {
    if (isDisconnecting) {
      return
    }

    setIsDisconnecting(true)
    try {
      toast.hide(WALLET_DISCONNECT_TOAST_ID)
      await disconnect()
    } catch (error) {
      toast.show({
        description: formatError(error),
        id: WALLET_DISCONNECT_TOAST_ID,
        label: 'Could not disconnect wallet',
        placement: 'bottom',
        variant: 'danger',
      })
    } finally {
      setIsDisconnecting(false)
    }
  }

  return (
    <Card className="gap-4" tone="surface">
      <View className="flex-row items-center gap-3">
        <View className="h-14 w-14 items-center justify-center rounded-full bg-bloom">
          <Sparkle color={PALETTE.sky} size={26} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="font-display text-xl text-foreground" numberOfLines={1}>
            {skrDomain ?? label}
          </Text>
          <Text className="font-body text-sm text-muted">{ellipsify(account.address)}</Text>
        </View>
        <IconButton icon="power" label="Disconnect wallet" onPress={() => void handleDisconnect()} />
      </View>
      {isSeekerVerified ? (
        <View className="flex-row items-center gap-1.5 self-start rounded-full bg-mint px-3 py-1.5">
          <Ionicons color={PALETTE.sky} name="checkmark-circle" size={14} />
          <Text className="font-body-extrabold text-xs text-sky">Seeker verified</Text>
        </View>
      ) : null}
    </Card>
  )
}
