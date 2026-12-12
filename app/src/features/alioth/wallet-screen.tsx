import Ionicons from '@expo/vector-icons/Ionicons'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { Stack, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'

import { CHAINS, isChainId } from '@/features/alioth/chains'
import { amount, price, shortAddress, usd } from '@/features/alioth/format'
import { AssetRow, List, Total } from '@/features/alioth/portfolio-screen'
import { useWalletPortfolio } from '@/features/alioth/queries'
import {
  ChangeText,
  CoinGeckoAttribution,
  EmptyState,
  ErrorState,
  LoadingRows,
  Pill,
  SectionTitle,
} from '@/features/alioth/ui/common'
import { PageTitle, SkyGlow } from '@/features/alioth/ui/kit'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const chainName = (network: string | undefined) => (isChainId(network) ? CHAINS[network].name : (network ?? ''))
const EVM_CHAINS = 'Ethereum, Base, Arbitrum, BNB Chain and Robinhood Chain'

/**
 * Any wallet someone shared or pasted: what it holds and what that's worth, read from CoinGecko. Holdings are public
 * on the blockchain; Alioth only reads them.
 */
export function WalletScreen({ address }: { address: string }) {
  const router = useRouter()
  const { mutedColor } = useTheme()
  const query = useWalletPortfolio(address)
  const [chain, setChain] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const evm = address.startsWith('0x')

  async function copy() {
    await Clipboard.setStringAsync(address)
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    setCopied(true)
    setTimeout(() => setCopied(false), 2_000)
  }

  const d = query.data
  const networks = d?.networks ?? []
  const holdings = (d?.holdings ?? []).filter(
    (h) => (h.valueUsd ?? 0) >= 0.01 && (chain === null || h.network === chain),
  )

  return (
    <ShellUiPage
      refreshControl={
        <RefreshControl onRefresh={() => void query.refetch()} refreshing={query.isRefetching} tintColor={mutedColor} />
      }
    >
      <Stack.Screen options={{ title: '' }} />
      <SkyGlow height={320} />
      <PageTitle subtitle={evm ? `On ${EVM_CHAINS}` : 'On Solana'} title="Wallet" />
      <Pressable
        accessibilityHint="Copies the wallet address"
        accessibilityLabel={`Wallet address ${address}`}
        accessibilityRole="button"
        className="flex-row items-center gap-2 self-start rounded-full border border-border bg-surface px-3 py-1.5"
        onPress={() => void copy()}
      >
        <Text className="font-body text-[13px] text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {shortAddress(address)}
        </Text>
        <Ionicons color={mutedColor} name={copied ? 'checkmark' : 'copy-outline'} size={13} />
        <Text className="font-body text-[13px] text-muted">{copied ? 'Copied' : 'Copy'}</Text>
      </Pressable>

      {query.isPending ? (
        <LoadingRows rows={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <Total label="Wallet value" pnl={d!.unrealizedPnlUsd} pnlLabel="unrealized" value={d!.totalValueUsd} />

          {networks.length > 1 ? (
            <ScrollView contentContainerClassName="gap-2" horizontal showsHorizontalScrollIndicator={false}>
              <Pill active={chain === null} label="All chains" onPress={() => setChain(null)} />
              {networks.map((n) => (
                <Pill
                  active={chain === n.network}
                  key={n.network}
                  label={`${chainName(n.network)} ${usd(n.valueUsd, { compact: true })}`}
                  onPress={() => setChain(n.network)}
                />
              ))}
            </ScrollView>
          ) : null}

          {holdings.length === 0 ? (
            <EmptyState
              detail={`CoinGecko shows nothing worth a cent or more in this wallet on ${evm ? EVM_CHAINS : 'Solana'}.`}
              icon="wallet-outline"
              title="No holdings found"
            />
          ) : (
            <View className="gap-3">
              <SectionTitle>Holdings</SectionTitle>
              <List>
                {holdings.slice(0, 50).map((h) => {
                  const token = h.tokenAddress
                  const where = evm && chain === null ? ` on ${chainName(h.network)}` : ''
                  return (
                    <AssetRow
                      change={<ChangeText className="text-xs" value={h.change24hPct} />}
                      detail={`${amount(h.amount)} at ${price(h.priceUsd)}${where}`}
                      image={h.image}
                      key={`${h.network ?? ''}:${h.address}`}
                      onPress={
                        token
                          ? () =>
                              router.push({
                                pathname: '/token/[address]',
                                params: { address: token, network: h.network },
                              })
                          : undefined
                      }
                      symbol={h.symbol}
                      value={usd(h.valueUsd)}
                    />
                  )
                })}
              </List>
              {evm ? (
                <Text className="font-body text-xs leading-5 text-muted">
                  Tokens with under $10K in their pools are left out: wallets collect junk tokens with made-up prices.
                </Text>
              ) : null}
            </View>
          )}

          <View className="flex-row items-start gap-2.5">
            <Ionicons color={mutedColor} name="eye-outline" size={16} style={{ marginTop: 2 }} />
            <Text className="flex-1 font-body text-sm leading-5 text-muted">
              Anyone can see what a wallet holds: it&apos;s public on the blockchain. Alioth only reads it and
              can&apos;t move anything.
            </Text>
          </View>
          <CoinGeckoAttribution />
        </>
      )}
    </ShellUiPage>
  )
}
