import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'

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
import { TokenRow } from '@/features/alioth/ui/token-row'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const TRENDING = 'trending'

export function DiscoverScreen() {
  const router = useRouter()
  const [tab, setTab] = useState<string>(TRENDING)
  const [query, setQuery] = useState('')
  const screeners = useScreeners()
  const trending = useTrending()
  const screener = useScreener(tab === TRENDING ? null : tab)
  const active = tab === TRENDING ? trending : screener
  const activeScreener = screeners.data?.screeners.find((s) => s.id === tab)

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
      <View className="flex-row items-center gap-2 rounded-2xl bg-neutral-100 px-3 dark:bg-neutral-900">
        <Ionicons color="#737373" name="search" size={18} />
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          className="flex-1 py-3 text-neutral-900 dark:text-neutral-50"
          onChangeText={setQuery}
          onSubmitEditing={submitQuery}
          placeholder="Paste a token address or link"
          placeholderTextColor="#737373"
          returnKeyType="go"
          value={query}
        />
        <Pressable accessibilityLabel="Scan a QR code" hitSlop={8} onPress={() => router.push('/scan')}>
          <Ionicons color="#3B82F6" name="scan" size={22} />
        </Pressable>
      </View>

      <ScrollView contentContainerClassName="gap-2" horizontal showsHorizontalScrollIndicator={false}>
        <Pill active={tab === TRENDING} label="Trending" onPress={() => setTab(TRENDING)} />
        {screeners.data?.screeners.map((s) => (
          <Pill active={tab === s.id} key={s.id} label={s.title} onPress={() => setTab(s.id)} />
        ))}
      </ScrollView>

      <View className="gap-1">
        <SectionTitle>{tab === TRENDING ? 'Trending on Solana' : (activeScreener?.title ?? 'Screener')}</SectionTitle>
        <Text className="text-sm text-neutral-500">
          {tab === TRENDING ? 'Most active tokens over the last 6 hours.' : activeScreener?.description}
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
          title="No tokens"
        />
      ) : (
        <View>
          {active.data.tokens.slice(0, 25).map((t) => (
            <TokenRow key={t.address} onPress={() => openToken(t.address)} token={t} />
          ))}
        </View>
      )}

      <Text className="text-center text-xs text-neutral-500">
        Facts, not advice. Always check a token before you buy.
      </Text>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
