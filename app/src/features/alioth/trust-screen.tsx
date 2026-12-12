import { Stack, useRouter } from 'expo-router'
import * as Linking from 'expo-linking'
import { Text, View } from 'react-native'

import { useServerHealth } from '@/features/alioth/queries'
import { FindingRow, SectionTitle } from '@/features/alioth/ui/common'
import { Button, Card, Divider, LineItem } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const REPO_URL = 'https://github.com/kunal-drall/alioth'
const PRIVACY_URL = `${REPO_URL}/blob/main/docs/PRIVACY.md`
const RELEASES_URL = `${REPO_URL}/releases`
const TERMS_URL = 'https://alioth.fun/terms.html'
/** The EAS-held release key. Every release's notes repeat it; an update signed by any other key won't install. */
const SIGNING_CERT_SHA256 =
  '44:01:60:22:B7:92:07:4B:C9:9D:8B:FA:65:95:BF:94:80:D3:21:46:1B:DA:50:70:98:2C:75:DB:C2:A3:B5:D9'

/** What Alioth can and can't do with your money and data, and how to check it yourself. */
export function TrustScreen() {
  const router = useRouter()
  const health = useServerHealth()
  const feePct = health.data ? `${(health.data.aliothFeeBps / 100).toFixed(2)}%` : '…'

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Trust and privacy' }} />
      <Text className="font-body text-[15px] leading-6 text-muted">
        What Alioth can and can’t do with your money and your data, and how to check it yourself.
      </Text>

      <View className="gap-0">
        <SectionTitle>Your money</SectionTitle>
        <FindingRow
          detail="Your wallet app holds your keys. Alioth never sees them and can’t move your funds. Every trade, send and Earn swap is signed in your wallet, after every cost is shown."
          level="ok"
          title="You sign everything"
        />
        <FindingRow
          detail="Practice trades are memos on Solana devnet that your wallet signs. Alioth’s server adds its signature only to pay the devnet network fee."
          level="ok"
          title="Practice money is separate"
        />
        <FindingRow
          detail="Alioth is in alpha. Real trades and Earn swaps use real money, so start small. The token check states facts from CoinGecko data. It is not financial advice."
          level="warn"
          title="Still an alpha"
        />
      </View>

      <View className="gap-3">
        <SectionTitle>Your data</SectionTitle>
        <Card className="gap-0" tone="surface">
          <LineItem
            hint="No sign-up, no database, no ads or trackers. Alioth’s server keeps caches and today’s practice count in memory only."
            label="Accounts"
            value="None"
          />
          <Divider />
          <LineItem
            hint="Sent when you open your portfolio or the league, export, trade or send. CoinGecko, Jupiter and Solana’s nodes receive it to answer those requests."
            label="Your wallet address"
            value="When needed"
          />
          <Divider />
          <LineItem hint="Used for rate limits. Railway, Alioth’s host, keeps request logs." label="Your IP address" value="Every request" />
          <Divider />
          <LineItem hint="Stored on your phone. The server is asked only for those tokens’ prices." label="Price alerts" value="On your phone" />
          <Divider />
          <LineItem
            hint="Real trades and practice memos are on public blockchains, as with any wallet. The weekly league shows your address or .skr name and results once you make two practice trades in a week."
            label="Onchain activity"
            value="Public"
          />
        </Card>
        <Text className="font-body text-sm leading-5 text-muted">Alioth doesn’t sell your data.</Text>
        <Button icon="document-text-outline" label="Read the privacy policy" onPress={() => void Linking.openURL(PRIVACY_URL)} size="md" variant="secondary" />
        <Button icon="reader-outline" label="Read the terms of use" onPress={() => void Linking.openURL(TERMS_URL)} size="md" variant="secondary" />
      </View>

      <View className="gap-3">
        <SectionTitle>Fees</SectionTitle>
        <Card className="gap-0" tone="surface">
          <LineItem hint="Shown on every quote and receipt, next to the trading cost and network fee." label="Alioth fee on real trades" strong value={feePct} />
        </Card>
        <Button icon="receipt-outline" label="See every fee" onPress={() => router.push('/fees')} size="md" variant="secondary" />
      </View>

      <View className="gap-3">
        <SectionTitle>Check Alioth yourself</SectionTitle>
        <View className="gap-0">
          <FindingRow
            detail="The app and server code are public on GitHub, including how every number on a quote and receipt is worked out."
            level="info"
            title="Open source"
          />
          <FindingRow
            detail="CoinGecko is called through Alioth’s server, so the app ships with no API keys. Every release is checked for them before it’s published."
            level="info"
            title="No API keys in the app"
          />
          <FindingRow
            detail={`Every release lists its APK’s SHA-256. Releases are signed with the certificate ${SIGNING_CERT_SHA256}, and Android refuses an update signed by any other key.`}
            level="info"
            title="Signed the same way every time"
          />
          <FindingRow
            detail="Trades use standard Solana signatures. Solana’s post-quantum signatures aren’t live yet."
            level="info"
            title="Signatures"
          />
        </View>
        <Button icon="logo-github" label="Open the code and releases" onPress={() => void Linking.openURL(RELEASES_URL)} size="md" variant="secondary" />
      </View>
    </ShellUiPage>
  )
}
