import Ionicons from '@expo/vector-icons/Ionicons'
import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Linking, Text, View } from 'react-native'

import { SKR_MINT } from '@/features/alioth/config'
import { price } from '@/features/alioth/format'
import { usePerks, useToken } from '@/features/alioth/queries'
import { ChangeText, CoinGeckoAttribution, SectionTitle, TokenAvatar } from '@/features/alioth/ui/common'
import { Card, PageTitle, PressableScale, Sparkle } from '@/features/alioth/ui/kit'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { PALETTE, useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import packageJson from '../../../package.json'

export function ProfileScreen() {
  const router = useRouter()
  const wallet = useMobileWallet()
  const { cluster } = useAppCluster()
  const { mutedColor } = useTheme()
  const perks = usePerks(wallet.account?.address)
  const isSeeker = perks.data?.seekerGenesisToken === true
  const used = perks.data ? Math.min(1, perks.data.practiceUsedToday / Math.max(1, perks.data.practiceDailyLimit)) : 0

  return (
    <ShellUiPage>
      <PageTitle title="You" />

      {wallet.account ? (
        <WalletFeatureAccount account={wallet.account} disconnect={wallet.disconnect} />
      ) : (
        <Card className="gap-3" tone="surface">
          <Text className="font-display text-2xl text-foreground">Connect your wallet</Text>
          <Text className="font-body text-sm leading-5 text-muted">
            Alioth works with any Mobile Wallet Adapter wallet, including the Seed Vault wallet built into Seeker. Your
            keys stay in your wallet.
          </Text>
          <WalletUiConnectButton className="mt-1" connect={wallet.connect} />
        </Card>
      )}

      <Card className="gap-3" tone={isSeeker ? 'bloom' : 'surface'}>
        <View className="flex-row items-center gap-2">
          <Sparkle color={isSeeker ? PALETTE.sky : PALETTE.bloom} size={18} />
          <Text className={`flex-1 font-display text-xl ${isSeeker ? 'text-sky' : 'text-foreground'}`}>
            Seeker perks
          </Text>
          {isSeeker ? (
            <View className="rounded-full bg-sky px-3 py-1">
              <Text className="font-body-extrabold text-xs text-bloom">On</Text>
            </View>
          ) : null}
        </View>
        <Text className={`font-body text-sm leading-5 ${isSeeker ? 'text-sky/85' : 'text-muted'}`}>
          {wallet.account
            ? isSeeker
              ? 'This wallet holds a Seeker Genesis Token, checked on mainnet.'
              : 'No Seeker Genesis Token in this wallet. Holders get 500 practice trades a day instead of 50.'
            : 'Connect the wallet that holds your Seeker Genesis Token to get 500 practice trades a day instead of 50.'}
        </Text>
        {perks.data ? (
          <View className="gap-1.5">
            <View className={`h-2.5 overflow-hidden rounded-full ${isSeeker ? 'bg-sky/15' : 'bg-surface-secondary'}`}>
              <View
                className={`h-full rounded-full ${isSeeker ? 'bg-sky' : 'bg-star'}`}
                style={{ width: `${Math.max(2, used * 100)}%` }}
              />
            </View>
            <Text className={`font-body-bold text-xs ${isSeeker ? 'text-sky' : 'text-muted'}`}>
              {perks.data.practiceUsedToday} of {perks.data.practiceDailyLimit} practice trades used today
            </Text>
          </View>
        ) : null}
      </Card>

      <SkrCard />

      <View className="gap-3">
        <SectionTitle>How Alioth makes money</SectionTitle>
        <Card className="gap-2" tone="surface">
          <Text className="font-display text-[34px] leading-[38px] text-foreground">
            {((perks.data?.aliothFeeBps ?? 0) / 100).toFixed(2)}%
          </Text>
          <Text className="font-body-bold text-sm text-foreground">Alioth fee on real trades during the alpha</Text>
          <Text className="font-body text-sm leading-5 text-muted">
            Every quote and receipt puts the Alioth fee, the trading cost, the network fee and any refundable deposit on
            separate lines. Alioth never holds your money: your wallet signs every trade.
          </Text>
        </Card>
      </View>

      <View className="gap-3">
        <SectionTitle>Settings</SectionTitle>
        <PressableScale
          accessibilityRole="button"
          className="flex-row items-center gap-3 rounded-3xl bg-surface px-4 py-4"
          onPress={() => router.push('/cluster')}
          pressedScale={0.98}
        >
          <Ionicons color={mutedColor} name="git-network-outline" size={20} />
          <Text className="flex-1 font-body-bold text-foreground">Network</Text>
          <Text className="font-body text-sm text-muted">{cluster.label}</Text>
          <Ionicons color={mutedColor} name="chevron-forward" size={18} />
        </PressableScale>
        <ShellUiThemeSwitcher />
      </View>

      <View className="items-center gap-1 pt-2">
        <Text className="text-center font-body text-xs text-muted">
          Facts, not financial advice. Crypto can lose value quickly.
        </Text>
        <Text className="text-center font-body text-xs text-muted">{`${Constants.expoConfig?.name ?? 'Alioth'} ${packageJson.version}`}</Text>
      </View>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

function SkrCard() {
  const router = useRouter()
  const skr = useToken(SKR_MINT)
  const t = skr.data?.token
  return (
    <View className="gap-1">
      <PressableScale
        accessibilityRole="button"
        className="flex-row items-center gap-3 rounded-3xl bg-surface px-3.5 py-3"
        onPress={() => router.push({ pathname: '/token/[address]', params: { address: SKR_MINT } })}
        pressedScale={0.98}
      >
        <TokenAvatar symbol="SKR" uri={t?.image} />
        <View className="flex-1 gap-0.5">
          <Text className="font-body-extrabold text-base text-foreground">SKR</Text>
          <Text className="font-body text-xs text-muted">The Seeker ecosystem token</Text>
        </View>
        <View className="items-end gap-0.5">
          <Text className="font-body-extrabold text-base text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
            {price(t?.priceUsd)}
          </Text>
          <ChangeText className="text-xs" value={t?.change24hPct} />
        </View>
      </PressableScale>
      <Text
        accessibilityRole="link"
        className="py-1 text-center font-body text-xs text-muted underline"
        onPress={() => void Linking.openURL('https://solanamobile.com/skr')}
      >
        Learn about SKR at solanamobile.com
      </Text>
    </View>
  )
}
