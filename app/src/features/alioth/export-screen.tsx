import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Stack } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { API_URL } from '@/features/alioth/config'
import { CoinGeckoAttribution, EmptyState, FindingRow } from '@/features/alioth/ui/common'
import { Button, Card } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'

type Kind = 'real' | 'practice'

/** Download the CSV from the Alioth server and hand it to Android's share sheet (Drive, email, Files, a spreadsheet app). */
async function exportCsv(wallet: string, kind: Kind) {
  const res = await fetch(`${API_URL}/v1/wallets/${wallet}/export?kind=${kind}`).catch(() => {
    throw new Error('Cannot reach Alioth right now. Check your connection.')
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error ?? `Export failed (${res.status})`)
  }
  const text = await res.text()
  const file = new File(Paths.cache, `alioth-${kind}-trades-${new Date().toISOString().slice(0, 10)}.csv`)
  if (file.exists) file.delete()
  file.create()
  await file.write(text)
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing isn’t available on this phone.')
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Save or send your trades' })
}

export function ExportScreen() {
  const wallet = useMobileWallet()
  const [busy, setBusy] = useState<Kind | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(kind: Kind) {
    if (!wallet.account) return
    setBusy(kind)
    setError(null)
    try {
      await exportCsv(wallet.account.address, kind)
    } catch (e) {
      setError(formatError(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Export trades' }} />
      {!wallet.account ? (
        <EmptyState
          action={<WalletUiConnectButton connect={wallet.connect} size="md" />}
          detail="Connect your wallet to export its trades as a spreadsheet."
          icon="document-text-outline"
          title="Connect your wallet"
        />
      ) : (
        <>
          <Card className="gap-3" tone="surface">
            <View className="gap-1.5">
              <Text className="font-body-medium text-[17px] text-foreground">Real trades</Text>
              <Text className="font-body text-sm leading-5 text-muted">
                Your wallet’s 500 most recent swaps on Solana from any app, not only Alioth: what you sold and bought, the amounts,
                each token’s USD price at that moment, and the transaction. Useful for taxes and your own records.
              </Text>
            </View>
            <Button icon="download-outline" label="Export real trades" loading={busy === 'real'} onPress={() => void run('real')} size="md" />
          </Card>
          <Card className="gap-3" tone="surface">
            <View className="gap-1.5">
              <Text className="font-body-medium text-[17px] text-foreground">Practice trades</Text>
              <Text className="font-body text-sm leading-5 text-muted">
                Every practice trade, with its CoinGecko price and the devnet transaction that records it. No real money.
              </Text>
            </View>
            <Button
              icon="download-outline"
              label="Export practice trades"
              loading={busy === 'practice'}
              onPress={() => void run('practice')}
              size="md"
              variant="secondary"
            />
          </Card>
          {error ? <FindingRow detail={error} level="warn" title="Export didn’t finish" /> : null}
          <Text className="font-body text-xs leading-4 text-muted">
            Files are CSV, which opens in Google Sheets, Excel and most tax tools. Prices at trade time come from CoinGecko.
          </Text>
          <CoinGeckoAttribution />
        </>
      )}
    </ShellUiPage>
  )
}
