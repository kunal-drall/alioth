import { Redirect, Stack, useRouter } from 'expo-router'
import { Text, View } from 'react-native'

import { isChainId } from '@/features/alioth/chains'
import { extractAddress } from '@/features/alioth/format'
import { useLookup } from '@/features/alioth/queries'
import { EmptyState, LoadingRows } from '@/features/alioth/ui/common'
import { Button, Card } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

/**
 * Text arrives from another app (a Telegram message, a post on X, a DEX link), a pasted line, a QR code or a link to
 * Alioth's site. If it holds an address, ask the server what it is and open that token or wallet; otherwise say what
 * was received and offer the other ways in.
 */
export function CheckFromAnywhereScreen({ text, network }: { text: string; network?: string }) {
  const router = useRouter()
  const found = extractAddress(text)
  const hint = isChainId(network) ? network : found?.network
  const lookup = useLookup(found?.address, hint)

  if (found && lookup.isPending) {
    return (
      <ShellUiPage>
        <Stack.Screen options={{ title: 'Check with Alioth' }} />
        <Text className="font-body text-muted">Finding out what this address is…</Text>
        <LoadingRows rows={3} />
      </ShellUiPage>
    )
  }
  const result = lookup.data
  if (found && result?.kind === 'wallet') {
    return <Redirect href={{ pathname: '/wallet/[address]', params: { address: result.address } }} />
  }
  if (found && result?.kind === 'token') {
    return (
      <Redirect href={{ pathname: '/token/[address]', params: { address: result.address, network: result.network } }} />
    )
  }
  // The lookup failed (or the server predates it): open it as a token, which finds its chain or says it can't.
  if (found && lookup.isError) {
    return <Redirect href={{ pathname: '/token/[address]', params: { address: found.address, network: hint } }} />
  }

  const none = found && result?.kind === 'none'
  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Check with Alioth' }} />
      {none ? (
        <EmptyState
          detail="This address is a program or another kind of account, not a token or a wallet. Alioth opens tokens and wallets."
          icon="help-circle-outline"
          title="Not a token or a wallet"
        />
      ) : (
        <EmptyState
          detail="Alioth looks for a token or wallet address, or a link that contains one. Select the address itself and try again."
          icon="search-outline"
          title="No address found"
        />
      )}
      {text ? (
        <Card className="gap-1.5" tone="surface">
          <Text className="font-body-medium text-xs text-muted">What Alioth received</Text>
          <Text className="font-body text-sm leading-5 text-foreground" numberOfLines={6} selectable>
            {text}
          </Text>
        </Card>
      ) : null}
      <View className="flex-row gap-3">
        <Button
          className="flex-1"
          icon="qr-code-outline"
          label="Scan a QR code"
          onPress={() => router.replace('/scan')}
        />
        <Button className="flex-1" label="Go to Discover" onPress={() => router.replace('/')} variant="secondary" />
      </View>
    </ShellUiPage>
  )
}
