import { Redirect, Stack, useRouter } from 'expo-router'
import { Text, View } from 'react-native'

import { extractTokenAddress } from '@/features/alioth/format'
import { EmptyState } from '@/features/alioth/ui/common'
import { Button, Card } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

/**
 * Text arrives from another app (a Telegram message, a post on X, a DEX link). If it holds a Solana address,
 * go straight to that token's check; otherwise say what was received and offer the other ways in.
 */
export function CheckFromAnywhereScreen({ text }: { text: string }) {
  const router = useRouter()
  const address = extractTokenAddress(text)
  if (address) return <Redirect href={{ pathname: '/token/[address]', params: { address } }} />
  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Check with Alioth' }} />
      <EmptyState
        detail="Alioth looks for a Solana token address or a link that contains one. Select the address itself and try again."
        icon="search-outline"
        title="No token address found"
      />
      {text ? (
        <Card className="gap-1.5" tone="surface">
          <Text className="font-body-medium text-xs text-muted">What Alioth received</Text>
          <Text className="font-body text-sm leading-5 text-foreground" numberOfLines={6}>
            {text}
          </Text>
        </Card>
      ) : null}
      <View className="flex-row gap-3">
        <Button className="flex-1" icon="qr-code-outline" label="Scan a QR code" onPress={() => router.replace('/scan')} />
        <Button className="flex-1" label="Go to Discover" onPress={() => router.replace('/')} variant="secondary" />
      </View>
    </ShellUiPage>
  )
}
