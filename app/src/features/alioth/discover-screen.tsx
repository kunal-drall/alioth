import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { ScrollView, Text, TextInput, View } from 'react-native'

import { extractTokenAddress } from '@/features/alioth/format'
import { useMovers, useScreener, useScreeners, useThemes, useTrending } from '@/features/alioth/queries'
import {
  CoinGeckoAttribution,
  EmptyState,
  ErrorState,
  LoadingRows,
  Pill,
  SectionTitle,
} from '@/features/alioth/ui/common'
import { MoverRow, ThemeCard } from '@/features/alioth/ui/discover'
import { Button, Card, Divider, IconButton, PageTitle, Segmented, SkyGlow, Sparkle } from '@/features/alioth/ui/kit'
import { TokenRow } from '@/features/alioth/ui/token-row'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const TRENDING = 'trending'
const BASE = 'base'

export function DiscoverScreen() {
  const router = useRouter()
  const { mutedColor } = useTheme()
  const [tab, setTab] = useState<string>(TRENDING)
  const [query, setQuery] = useState('')
  const screeners = useScreeners()
  const trending = useTrending()
  const baseTrending = useTrending(BASE)
  const screener = useScreener(tab === TRENDING || tab === BASE ? null : tab)
  const active = tab === TRENDING ? trending : tab === BASE ? baseTrending : screener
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
        subtitle="Tokens moving on Solana and Base right now"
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
            That doesn&apos;t look like a Solana or Base token address. Paste the address, or a link that contains it.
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

      <TopMovers onOpen={openToken} />
      <Themes />

      <ScrollView
        className="-mx-5"
        contentContainerClassName="gap-2 px-5"
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        <Pill active={tab === TRENDING} label="Trending" onPress={() => setTab(TRENDING)} />
        <Pill active={tab === BASE} label="Trending on Base" onPress={() => setTab(BASE)} />
        {screeners.data?.screeners.map((s) => (
          <Pill active={tab === s.id} key={s.id} label={s.title} onPress={() => setTab(s.id)} />
        ))}
      </ScrollView>

      <View className="gap-1">
        <SectionTitle>
          {tab === TRENDING ? 'Trending on Solana' : tab === BASE ? 'Trending on Base' : (activeScreener?.title ?? 'Screener')}
        </SectionTitle>
        <Text className="font-body text-sm leading-5 text-muted">
          {tab === TRENDING
            ? 'The most active tokens over the last 6 hours.'
            : tab === BASE
              ? 'The most active tokens on Base over the last 6 hours. Check them and practice trading them; real trades on Base are coming.'
              : activeScreener?.description}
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

function TopMovers({ onOpen }: { onOpen: (address: string) => void }) {
  const [side, setSide] = useState<'up' | 'down'>('up')
  const movers = useMovers('24h')
  const list = side === 'up' ? movers.data?.gainers : movers.data?.losers
  return (
    <View className="gap-3">
      <View className="gap-1">
        <SectionTitle>Top movers today</SectionTitle>
        <Text className="font-body text-sm leading-5 text-muted">
          Solana coins with the biggest moves in 24 hours, and why they moved. Only coins with real liquidity on Solana.
        </Text>
      </View>
      <Segmented
        onChange={setSide}
        options={[
          { value: 'up', label: 'Rising', icon: 'trending-up' },
          { value: 'down', label: 'Falling', icon: 'trending-down' },
        ]}
        value={side}
      />
      {movers.isPending ? (
        <LoadingRows rows={4} />
      ) : movers.isError ? (
        <ErrorState error={movers.error} onRetry={() => void movers.refetch()} />
      ) : !list || list.length === 0 ? (
        <EmptyState detail="No coin passes the filters right now." icon="pulse-outline" title="Quiet market" />
      ) : (
        <Card className="p-0 py-1" tone="surface">
          {list.slice(0, 5).map((t, i) => (
            <View key={t.address}>
              {i > 0 ? <Divider className="mx-4" /> : null}
              <MoverRow onPress={() => onOpen(t.address)} token={t} />
            </View>
          ))}
        </Card>
      )}
    </View>
  )
}

function Themes() {
  const router = useRouter()
  const themes = useThemes()
  if (themes.isError || (themes.data && themes.data.themes.length === 0)) return null
  return (
    <View className="gap-3">
      <View className="gap-1">
        <SectionTitle>Invest in an idea</SectionTitle>
        <Text className="font-body text-sm leading-5 text-muted">
          Themes group Solana coins by what they do, using CoinGecko&apos;s categories.
        </Text>
      </View>
      {themes.isPending ? (
        <LoadingRows rows={1} />
      ) : (
        <ScrollView className="-mx-5" contentContainerClassName="gap-3 px-5" horizontal showsHorizontalScrollIndicator={false}>
          {themes.data.themes.map((t) => (
            <ThemeCard key={t.id} onPress={() => router.push({ pathname: '/theme/[id]', params: { id: t.id } })} theme={t} />
          ))}
        </ScrollView>
      )}
    </View>
  )
}
