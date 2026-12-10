import Ionicons from '@expo/vector-icons/Ionicons'
import Constants from 'expo-constants'
import { Link, useRouter } from 'expo-router'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Linking, Pressable, Text, View } from 'react-native'

import { SKR_MINT } from '@/features/alioth/config'
import { price } from '@/features/alioth/format'
import { usePerks, useToken } from '@/features/alioth/queries'
import { ChangeText, CoinGeckoAttribution, TokenAvatar } from '@/features/alioth/ui/common'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import packageJson from '../../../package.json'

export function ProfileScreen() {
  const wallet = useMobileWallet()
  const { cluster } = useAppCluster()
  const { tintColor } = useTheme()
  const perks = usePerks(wallet.account?.address)
  const isSeeker = perks.data?.seekerGenesisToken === true

  return (
    <ShellUiPage>
      {wallet.account ? (
        <WalletFeatureAccount account={wallet.account} disconnect={wallet.disconnect} />
      ) : (
        <Card className="gap-3 p-5">
          <Card.Title className="text-xl font-bold">Connect your wallet</Card.Title>
          <Card.Description>
            {"Works with any Mobile Wallet Adapter wallet, including the Seeker's built-in Seed Vault wallet."}
          </Card.Description>
          <WalletUiConnectButton connect={wallet.connect} size="lg">
            Connect wallet
          </WalletUiConnectButton>
        </Card>
      )}

      <Card className="gap-3 p-5">
        <View className="flex-row items-center gap-2">
          <Ionicons color={tintColor} name="phone-portrait-outline" size={22} />
          <Card.Title className="flex-1 text-xl font-bold">Seeker perks</Card.Title>
          {isSeeker ? (
            <Chip color="success" size="sm" variant="soft">
              Active
            </Chip>
          ) : null}
        </View>
        <Perk
          active={isSeeker}
          detail={
            perks.data
              ? `${perks.data.practiceUsedToday} of ${perks.data.practiceDailyLimit} used today.`
              : 'Seeker Genesis Token holders get 500 practice trades a day instead of 50.'
          }
          title="10x practice trades"
        />
        <Perk
          active={Boolean(wallet.account)}
          detail="Your .skr name shows instead of your address when you have one."
          title=".skr name"
        />
        <Text className="text-xs text-neutral-500">
          {wallet.account
            ? isSeeker
              ? 'Verified on mainnet: this wallet holds a Seeker Genesis Token.'
              : 'No Seeker Genesis Token found in this wallet.'
            : 'Connect the wallet that holds your Seeker Genesis Token.'}
        </Text>
      </Card>

      <SkrCard />

      <Card className="gap-3 p-5">
        <Card.Title className="text-xl font-bold">How Alioth makes money</Card.Title>
        <Card.Description className="leading-relaxed">
          Alioth fee: {((perks.data?.aliothFeeBps ?? 0) / 100).toFixed(2)}% during alpha. Every quote and receipt lists
          the Alioth fee, trading cost, network fee and any refundable deposit on separate lines. Alioth never holds
          your funds: your wallet signs every trade.
        </Card.Description>
      </Card>

      <Link asChild href="/cluster">
        <Pressable accessibilityRole="button">
          <Card className="gap-1 p-5">
            <View className="flex-row items-center gap-2">
              <Ionicons color={tintColor} name="server-outline" size={22} />
              <Card.Title className="flex-1 text-lg font-bold">Network</Card.Title>
              <Text className="text-neutral-500">{cluster.label}</Text>
              <Ionicons color={tintColor} name="chevron-forward" size={18} />
            </View>
          </Card>
        </Pressable>
      </Link>

      <ShellUiThemeSwitcher />

      <View className="items-center gap-1">
        <Text className="text-center text-xs text-neutral-500">
          Facts, not financial advice. Crypto can lose value quickly.
        </Text>
        <Text className="text-center text-xs text-neutral-500">{`${Constants.expoConfig?.name ?? 'Alioth'} v${packageJson.version}`}</Text>
      </View>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

function Perk({ title, detail, active }: { title: string; detail: string; active: boolean }) {
  return (
    <View className="flex-row gap-3">
      <Ionicons
        color={active ? '#10B981' : '#737373'}
        name={active ? 'checkmark-circle' : 'ellipse-outline'}
        size={20}
      />
      <View className="flex-1">
        <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{title}</Text>
        <Text className="text-sm text-neutral-500">{detail}</Text>
      </View>
    </View>
  )
}

function SkrCard() {
  const router = useRouter()
  const skr = useToken(SKR_MINT)
  const t = skr.data?.token
  return (
    <Pressable onPress={() => router.push({ pathname: '/token/[address]', params: { address: SKR_MINT } })}>
      <Card className="flex-row items-center gap-3 p-5">
        <TokenAvatar symbol="SKR" uri={t?.image} />
        <View className="flex-1">
          <Text className="font-semibold text-neutral-900 dark:text-neutral-50">SKR</Text>
          <Text className="text-xs text-neutral-500">Seeker ecosystem token</Text>
        </View>
        <View className="items-end">
          <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{price(t?.priceUsd)}</Text>
          <ChangeText className="text-xs" value={t?.change24hPct} />
        </View>
      </Card>
      <Text
        className="pt-1 text-center text-xs text-neutral-500"
        onPress={() => void Linking.openURL('https://solanamobile.com/skr')}
      >
        Learn about SKR at solanamobile.com
      </Text>
    </Pressable>
  )
}
