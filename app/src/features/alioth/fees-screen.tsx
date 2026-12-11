import { useQuery } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import { Text, View } from 'react-native'

import { api } from '@/features/alioth/api'
import { SectionTitle } from '@/features/alioth/ui/common'
import { Card, Divider, LineItem } from '@/features/alioth/ui/kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

// Mirrors the server: 5,000 lamports base fee plus a priority fee capped at 200,000 lamports (server/src/jupiter.ts),
// and the rent-exempt deposit for one token account (server/src/solana-rpc.ts).
const SWAP_NETWORK_FEE_MAX_SOL = 0.000205
const SEND_NETWORK_FEE_SOL = 0.000006
const TOKEN_ACCOUNT_DEPOSIT_SOL = 0.00203928
const SLIPPAGE_PCT = 0.5

/** Every cost in one place, in the order you meet them. The live Alioth fee comes from the server. */
export function FeesScreen() {
  const health = useQuery({ queryKey: ['health'], queryFn: () => api<{ aliothFeeBps: number }>('/health'), staleTime: 5 * 60_000 })
  const feePct = health.data ? `${(health.data.aliothFeeBps / 100).toFixed(2)}%` : '…'

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Fees' }} />
      <Text className="font-body text-[15px] leading-6 text-muted">
        Alioth never holds your money: your wallet signs every transaction. Every quote and receipt shows these costs on separate
        lines before and after you trade.
      </Text>

      <View className="gap-3">
        <SectionTitle>Real trades</SectionTitle>
        <Card className="gap-0" tone="surface">
          <LineItem hint="Free during the alpha. Set on the server and shown on every quote." label="Alioth fee" strong value={feePct} />
          <Divider />
          <LineItem
            hint="What the route costs against CoinGecko’s market price: pool fees, price impact and spread together. You see it before you approve."
            label="Trading cost"
            value="Varies"
          />
          <Divider />
          <LineItem
            hint="If the price moves further than this before your trade lands, it cancels instead of filling worse."
            label="Price move allowed"
            value={`${SLIPPAGE_PCT}%`}
          />
          <Divider />
          <LineItem hint="Paid to Solana, not to Alioth. Usually far less than the cap." label="Network fee" value={`Up to ${SWAP_NETWORK_FEE_MAX_SOL} SOL`} />
          <Divider />
          <LineItem
            hint="Only the first time you hold a token. Solana keeps it as a deposit, and you get it back if you close the empty token account."
            label="Token account deposit"
            value={`${TOKEN_ACCOUNT_DEPOSIT_SOL} SOL`}
          />
        </Card>
      </View>

      <View className="gap-3">
        <SectionTitle>Practice trades</SectionTitle>
        <Card className="gap-0" tone="surface">
          <LineItem hint="Alioth pays the devnet network fee. No real money moves." label="Cost to you" strong value="Free" />
          <Divider />
          <LineItem hint="500 a day for wallets that hold a Seeker Genesis Token." label="Daily limit" value="50 trades" />
        </Card>
      </View>

      <View className="gap-3">
        <SectionTitle>Sending</SectionTitle>
        <Card className="gap-0" tone="surface">
          <LineItem label="Alioth fee" strong value="None" />
          <Divider />
          <LineItem hint="Paid to Solana." label="Network fee" value={`About ${SEND_NETWORK_FEE_SOL} SOL`} />
          <Divider />
          <LineItem
            hint="Only if the person has never held that token. The account is theirs, and they can close it later to reclaim the deposit."
            label="Their token account"
            value={`${TOKEN_ACCOUNT_DEPOSIT_SOL} SOL`}
          />
        </Card>
      </View>

      <View className="gap-3">
        <SectionTitle>Always free</SectionTitle>
        <Card className="gap-0" tone="surface">
          <LineItem label="Token checks, movers and themes" value="Free" />
          <Divider />
          <LineItem label="Receiving" value="Free" />
          <Divider />
          <LineItem label="Price alerts, widget and weekly digest" value="Free" />
          <Divider />
          <LineItem label="Exporting your trades" value="Free" />
        </Card>
      </View>
    </ShellUiPage>
  )
}
