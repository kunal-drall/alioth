import Ionicons from '@expo/vector-icons/Ionicons'
import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { requestPinWidget } from 'react-native-android-widget'

import { SKR_MINT } from '@/features/alioth/config'
import { price } from '@/features/alioth/format'
import { usePerks, useServerHealth, useToken } from '@/features/alioth/queries'
import { ChangeText, CoinGeckoAttribution, SectionTitle, TokenAvatar } from '@/features/alioth/ui/common'
import { Button, Card, Figure, PageTitle, PressableScale, SkyGlow, Sparkle } from '@/features/alioth/ui/kit'
import { MOVERS_WIDGET } from '@/features/alioth/widget/movers-widget'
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
  const { colors, mutedColor } = useTheme()
  const perks = usePerks(wallet.account?.address)
  const health = useServerHealth()
  const isSeeker = perks.data?.seekerGenesisToken === true
  const standardLimit = (perks.data?.practiceDailyLimitStandard ?? 200).toLocaleString('en-US')
  const seekerLimit = (perks.data?.practiceDailyLimitSeeker ?? 2_000).toLocaleString('en-US')
  const used = perks.data ? Math.min(1, perks.data.practiceUsedToday / Math.max(1, perks.data.practiceDailyLimit)) : 0
  const [widgetHint, setWidgetHint] = useState<string | null>(null)

  async function addWidget() {
    const asked = await requestPinWidget({ widgetName: MOVERS_WIDGET }).catch(() => false)
    setWidgetHint(
      asked
        ? null
        : 'Your launcher can’t add widgets from an app. Long-press your home screen, tap Widgets, and find Alioth.',
    )
  }

  return (
    <ShellUiPage>
      <SkyGlow />
      <PageTitle title="You" />

      {wallet.account ? (
        <WalletFeatureAccount account={wallet.account} disconnect={wallet.disconnect} />
      ) : (
        <Card className="gap-3 p-6" tone="glow">
          <Text className="font-body-semibold text-2xl text-foreground" style={{ letterSpacing: -0.6 }}>
            Connect your wallet
          </Text>
          <Text className="font-body text-sm leading-5 text-muted">
            Alioth works with any Mobile Wallet Adapter wallet, including the Seed Vault wallet built into Seeker. Your
            keys stay in your wallet.
          </Text>
          <WalletUiConnectButton className="mt-1" connect={wallet.connect} />
        </Card>
      )}

      <Card className="gap-3" edge={isSeeker ? `${PALETTE.royal}88` : undefined} tone="surface">
        <View className="flex-row items-center gap-2.5">
          <Sparkle size={16} />
          <Text className="flex-1 font-body-medium text-[17px] text-foreground">Seeker perks</Text>
          {isSeeker ? (
            <View className="rounded-full bg-foreground px-3 py-1">
              <Text className="font-body-semibold text-xs text-background">On</Text>
            </View>
          ) : null}
        </View>
        <Text className="font-body text-sm leading-5 text-muted">
          {wallet.account
            ? isSeeker
              ? 'This wallet holds a Seeker Genesis Token, checked on mainnet.'
              : `No Seeker Genesis Token in this wallet. Holders get ${seekerLimit} practice trades a day instead of ${standardLimit}, and a green tick in the weekly league.`
            : `Connect the wallet that holds your Seeker Genesis Token to get ${seekerLimit} practice trades a day instead of ${standardLimit}, and a green tick in the weekly league.`}
        </Text>
        {perks.data ? (
          <View className="gap-1.5">
            <View className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
              <View
                className="h-full rounded-full"
                style={{ backgroundColor: colors.accent, width: `${Math.max(2, used * 100)}%` }}
              />
            </View>
            <Text className="font-body text-xs text-muted">
              {perks.data.practiceUsedToday} of {perks.data.practiceDailyLimit} practice trades used today
            </Text>
          </View>
        ) : null}
      </Card>

      <SkrCard />

      <View className="gap-3">
        <SectionTitle>Tools</SectionTitle>
        <View className="overflow-hidden rounded-3xl border border-border bg-surface">
          <NavRow detail="Practice money, real prices" icon="trophy-outline" label="Weekly league" onPress={() => router.push('/league')} />
          <NavRow
            detail="Strategies that trade practice money by fixed rules"
            icon="navigate-circle-outline"
            label="Autopilot"
            onPress={() => router.push('/autopilot')}
          />
          <NavRow detail="Put idle SOL or USDC to work" icon="trending-up-outline" label="Earn" onPress={() => router.push('/earn')} />
          <NavRow detail="Hear when a price crosses your line" icon="notifications-outline" label="Price alerts" onPress={() => router.push('/alerts')} />
          <NavRow detail="League place, movers and themes" icon="calendar-outline" label="Your week" onPress={() => router.push('/digest')} />
          <NavRow detail="A spreadsheet of real or practice trades" icon="document-text-outline" label="Export trades" onPress={() => router.push('/export')} />
          {health.data?.onrampConfigured ? (
            <NavRow detail="Buy USDC or SOL with a card, on Coinbase" icon="card-outline" label="Add money" onPress={() => router.push('/add-money')} />
          ) : null}
          <NavRow detail="Your address and QR code" icon="arrow-down-circle-outline" label="Receive" onPress={() => router.push('/receive')} />
          <NavRow detail="SOL, USDC or any token" icon="arrow-up-circle-outline" label="Send" onPress={() => router.push('/send')} />
        </View>
        <Card className="gap-3" tone="surface">
          <View className="gap-1.5">
            <Text className="font-body-medium text-[15px] text-foreground">Today’s risers on your home screen</Text>
            <Text className="font-body text-sm leading-5 text-muted">
              A widget with the top three risers on Solana. Tap one to open its check.
            </Text>
          </View>
          <Button icon="add" label="Add the widget" onPress={() => void addWidget()} size="md" variant="secondary" />
          {widgetHint ? <Text className="font-body text-xs leading-4 text-muted">{widgetHint}</Text> : null}
        </Card>
        <Card className="gap-1.5" tone="surface">
          <Text className="font-body-medium text-[15px] text-foreground">Check a token from any app</Text>
          <Text className="font-body text-sm leading-5 text-muted">
            In Telegram, X or your browser, select a token address and tap Check with Alioth in the menu, or share a link to Alioth. The
            check opens here.
          </Text>
        </Card>
      </View>

      <View className="gap-3">
        <SectionTitle>How Alioth makes money</SectionTitle>
        <Card className="gap-2" tone="surface">
          <Figure size={40}>{`${((perks.data?.aliothFeeBps ?? 0) / 100).toFixed(2)}%`}</Figure>
          <Text className="font-body-medium text-sm text-foreground">Alioth fee on real trades during the alpha</Text>
          <Text className="font-body text-sm leading-5 text-muted">
            Every quote and receipt puts the Alioth fee, the trading cost, the network fee and any refundable deposit on
            separate lines. Alioth never holds your money: your wallet signs every trade.
          </Text>
          <Text
            accessibilityRole="link"
            className="font-body-medium text-sm text-foreground underline"
            onPress={() => router.push('/fees')}
          >
            See every fee
          </Text>
        </Card>
        <View className="overflow-hidden rounded-3xl border border-border bg-surface">
          <NavRow
            detail="Your keys, your data, and how to check Alioth"
            icon="shield-checkmark-outline"
            label="Trust and privacy"
            onPress={() => router.push('/trust')}
          />
        </View>
      </View>

      <View className="gap-3">
        <SectionTitle>Settings</SectionTitle>
        <PressableScale
          accessibilityRole="button"
          className="flex-row items-center gap-3 rounded-3xl border border-border bg-surface px-4 py-4"
          onPress={() => router.push('/cluster')}
          pressedScale={0.985}
        >
          <Ionicons color={mutedColor} name="git-network-outline" size={20} />
          <Text className="flex-1 font-body-medium text-foreground">Network</Text>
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

function NavRow({
  icon,
  label,
  detail,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  detail: string
  onPress: () => void
}) {
  const { mutedColor } = useTheme()
  return (
    <PressableScale accessibilityRole="button" className="flex-row items-center gap-3 px-4 py-3.5" onPress={onPress} pressedScale={0.985}>
      <Ionicons color={mutedColor} name={icon} size={20} />
      <View className="flex-1 gap-0.5">
        <Text className="font-body-medium text-foreground">{label}</Text>
        <Text className="font-body text-xs text-muted">{detail}</Text>
      </View>
      <Ionicons color={mutedColor} name="chevron-forward" size={18} />
    </PressableScale>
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
        className="flex-row items-center gap-3.5 rounded-3xl border border-border bg-surface px-4 py-3.5"
        onPress={() => router.push({ pathname: '/token/[address]', params: { address: SKR_MINT } })}
        pressedScale={0.985}
      >
        <TokenAvatar symbol="SKR" uri={t?.image} />
        <View className="flex-1 gap-1">
          <Text className="font-body-medium text-base text-foreground">SKR</Text>
          <Text className="font-body text-xs text-muted">The Seeker ecosystem token</Text>
        </View>
        <View className="items-end gap-1">
          <Text className="font-body-medium text-base text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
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
