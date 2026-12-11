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
import { Button, Card, IconButton, PageTitle, Sparkle } from '@/features/alioth/ui/kit'
import { TokenRow } from '@/features/alioth/ui/token-row'
import { PALETTE, useTheme } from '@/features/shell/data-access/use-theme'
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
      <PageTitle
        right={<IconButton icon="scan" label="Scan a QR code" onPress={() => router.push('/scan')} />}
        subtitle="Tokens moving on Solana right now"
        title="Discover"
      />

      <View className="gap-1.5">
        <View className="h-14 flex-row items-center gap-2.5 rounded-full bg-surface px-5">
          <Ionicons color={mutedColor} name="search" size={19} />
          <TextInput
            accessibilityLabel="Token address or link"
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 font-body text-base text-foreground"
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

      <Card className="gap-3" tone="star">
        <View className="flex-row items-center gap-2">
          <Sparkle color={PALETTE.sky} size={16} />
          <Text className="font-body-extrabold text-sm text-sky">Before you buy</Text>
        </View>
        <Text className="font-display text-[26px] leading-[30px] text-sky">Check any token in one tap.</Text>
        <Text className="font-body text-sm leading-5 text-sky/80">
          Paste an address or scan a QR code. Alioth checks liquidity, holders, mint and freeze rights, and the honeypot
          test, then explains each finding in plain words.
        </Text>
        <Button
          className="mt-1 self-start"
          icon="qr-code"
          label="Scan a QR code"
          onPress={() => router.push('/scan')}
          size="md"
          variant="ink"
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
        <View className="gap-2">
          {active.data.tokens.slice(0, 25).map((t) => (
            <TokenRow key={t.address} onPress={() => openToken(t.address)} token={t} />
          ))}
        </View>
      )}

      <Text className="text-center font-body text-xs text-muted">
        Facts, not advice. Check a token before you buy it.
      </Text>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
