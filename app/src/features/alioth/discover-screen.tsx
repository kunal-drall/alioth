import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { ScrollView, Text, TextInput, View } from 'react-native'

import { extractTokenAddress } from '@/features/alioth/format'
import { useScreener, useScreeners, useTrending } from '@/features/alioth/queries'
import {
  CoinGeckoAttribution,
  EmptyState,
  ErrorState,
  LoadingRows,
  Pill,
  SectionTitle,
} from '@/features/alioth/ui/common'
import { Button, Card, Divider, IconButton, PageTitle, SkyGlow, Sparkle } from '@/features/alioth/ui/kit'
import { TokenRow } from '@/features/alioth/ui/token-row'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const TRENDING = 'trending'

export function DiscoverScreen() {
  const router = useRouter()
  const { mutedColor } = useTheme()
  const [tab, setTab] = useState<string>(TRENDING)
  const [query, setQuery] = useState('')
  const screeners = useScreeners()
  const trending = useTrending()
  const screener = useScreener(tab === TRENDING ? null : tab)
  const active = tab === TRENDING ? trending : screener
  const activeScreener = screeners.data?.screeners.find((s) => s.id === tab)
  const invalid = query.trim().length > 0 && !extractTokenAddress(query)

  const openToken = (address: string) => router.push({ pathname: '/token/[address]', params: { address } })

  function submitQuery() {
    const address = extractTokenAddress(query)
    if (address) {
      setQuery('')
      openToken(address)
    }
  }

  return (
    <ShellUiPage>
      <SkyGlow />
      <PageTitle
        right={<IconButton icon="scan" label="Scan a QR code" onPress={() => router.push('/scan')} />}
        subtitle="Tokens moving on Solana right now"
        title="Discover"
      />

      <View className="gap-1.5">
        <View className="h-[52px] flex-row items-center gap-2.5 rounded-full border border-border bg-surface px-5">
          <Ionicons color={mutedColor} name="search" size={18} />
          <TextInput
            accessibilityLabel="Token address or link"
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 font-body text-[15px] text-foreground"
            onChangeText={setQuery}
            onSubmitEditing={submitQuery}
            placeholder="Paste a token address or link"
            placeholderTextColor={mutedColor}
            returnKeyType="go"
            value={query}
          />
        </View>
        {invalid ? (
          <Text className="px-5 font-body text-xs text-danger">
            That doesn&apos;t look like a Solana token address. Paste the address, or a link that contains it.
          </Text>
        ) : null}
      </View>

      <Card className="gap-3 p-6" tone="glow">
        <Sparkle size={18} />
        <Text className="font-body-semibold text-[28px] leading-[32px] text-foreground" style={{ letterSpacing: -0.9 }}>
          Check any token in one tap.
        </Text>
        <Text className="font-body text-sm leading-5 text-muted">
          Paste an address or scan a QR code. Alioth checks liquidity, holders, mint and freeze rights, and the honeypot
          test, then explains each finding in plain words.
        </Text>
        <Button
          className="mt-2 self-start"
          icon="qr-code-outline"
          label="Scan a QR code"
          onPress={() => router.push('/scan')}
          size="md"
        />
      </Card>

      <ScrollView
        className="-mx-5"
        contentContainerClassName="gap-2 px-5"
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        <Pill active={tab === TRENDING} label="Trending" onPress={() => setTab(TRENDING)} />
        {screeners.data?.screeners.map((s) => (
          <Pill active={tab === s.id} key={s.id} label={s.title} onPress={() => setTab(s.id)} />
        ))}
      </ScrollView>

      <View className="gap-1">
        <SectionTitle>{tab === TRENDING ? 'Trending on Solana' : (activeScreener?.title ?? 'Screener')}</SectionTitle>
        <Text className="font-body text-sm leading-5 text-muted">
          {tab === TRENDING ? 'The most active tokens over the last 6 hours.' : activeScreener?.description}
        </Text>
      </View>

      {active.isPending ? (
        <LoadingRows />
      ) : active.isError ? (
        <ErrorState error={active.error} onRetry={() => void active.refetch()} />
      ) : active.data.tokens.length === 0 ? (
        <EmptyState
          detail="Nothing matches this screener right now. Try another one."
          icon="funnel-outline"
          title="No tokens right now"
        />
      ) : (
        <Card className="p-0 py-1" tone="surface">
          {active.data.tokens.slice(0, 25).map((t, i) => (
            <View key={t.address}>
              {i > 0 ? <Divider className="mx-4" /> : null}
              <TokenRow onPress={() => openToken(t.address)} token={t} />
            </View>
          ))}
        </Card>
      )}

      <Text className="text-center font-body text-xs text-muted">
        Facts, not advice. Check a token before you buy it.
      </Text>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
