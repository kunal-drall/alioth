import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import * as Haptics from 'expo-haptics'
import { Stack, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Text, TextInput, View } from 'react-native'

import { $alerts, addAlert, removeAlert, type PriceAlert } from '@/features/alioth/alerts/alerts-store'
import { ensureAlertsTask } from '@/features/alioth/alerts/background'
import {
  cancelWeeklyDigest,
  ensureNotificationPermission,
  isWeeklyDigestScheduled,
  scheduleWeeklyDigest,
} from '@/features/alioth/alerts/notifications'
import { pct, price, timeAgo } from '@/features/alioth/format'
import { useToken } from '@/features/alioth/queries'
import { CoinGeckoAttribution, EmptyState, ErrorState, FindingRow, LoadingRows, Pill, SectionTitle, TokenAvatar } from '@/features/alioth/ui/common'
import { Button, Card, Divider, IconButton, Segmented } from '@/features/alioth/ui/kit'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { formatError } from '@/features/wallet/util/format-error'

const BLOCKED =
  'Notifications are off for Alioth. Turn them on in Android settings, or the alert can only show while Alioth is open.'

function describe(a: PriceAlert) {
  return `${a.direction === 'above' ? 'Goes above' : 'Falls below'} ${price(a.targetUsd)}`
}

export function AlertsScreen() {
  const router = useRouter()
  const alerts = useStore($alerts)
  const waiting = alerts.filter((a) => !a.firedAt)
  const fired = alerts.filter((a) => a.firedAt).slice(0, 10)

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Price alerts' }} />
      {alerts.length === 0 ? (
        <EmptyState
          action={<Button label="Find a token" onPress={() => router.navigate('/')} size="md" />}
          detail="Open any token and tap the bell. Alioth checks CoinGecko’s price about every 15 minutes, and every minute while the app is open."
          icon="notifications-outline"
          title="No alerts yet"
        />
      ) : (
        <>
          <View className="gap-3">
            <SectionTitle>Watching</SectionTitle>
            {waiting.length === 0 ? <Text className="font-body text-muted">Every alert has fired. Set a new one from any token.</Text> : null}
            {waiting.length > 0 ? (
              <Card className="gap-0 py-1" tone="surface">
                {waiting.map((a, i) => (
                  <View key={a.id}>
                    {i > 0 ? <Divider /> : null}
                    <AlertRow a={a} onOpen={() => router.push({ pathname: '/token/[address]', params: { address: a.mint } })} />
                  </View>
                ))}
              </Card>
            ) : null}
          </View>
          {fired.length > 0 ? (
            <View className="gap-3">
              <SectionTitle>Fired</SectionTitle>
              <Card className="gap-0 py-1" tone="surface">
                {fired.map((a, i) => (
                  <View key={a.id}>
                    {i > 0 ? <Divider /> : null}
                    <AlertRow a={a} onOpen={() => router.push({ pathname: '/token/[address]', params: { address: a.mint } })} />
                  </View>
                ))}
              </Card>
            </View>
          ) : null}
        </>
      )}
      <DigestToggle />
      <Text className="font-body text-xs leading-4 text-muted">
        Alerts stay on this phone. Alioth’s server only sees which prices to fetch, never who is watching.
      </Text>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

function AlertRow({ a, onOpen }: { a: PriceAlert; onOpen: () => void }) {
  return (
    <View className="flex-row items-center gap-3 py-3">
      <TokenAvatar symbol={a.symbol} uri={a.image} />
      <View className="flex-1 gap-0.5">
        <Text className="font-body-medium text-[15px] text-foreground" onPress={onOpen}>
          {a.symbol}
        </Text>
        <Text className="font-body text-xs text-muted">
          {a.firedAt ? `Fired ${timeAgo(Math.floor(a.firedAt / 1000))} at ${price(a.firedPriceUsd)}` : describe(a)}
        </Text>
      </View>
      <IconButton icon="trash-outline" label={`Delete ${a.symbol} alert`} onPress={() => removeAlert(a.id)} />
    </View>
  )
}

function DigestToggle() {
  const [on, setOn] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    void isWeeklyDigestScheduled().then(setOn).catch(() => setOn(false))
  }, [])
  async function toggle() {
    setError(null)
    try {
      if (on) {
        await cancelWeeklyDigest()
        setOn(false)
        return
      }
      if (!(await ensureNotificationPermission())) return setError(BLOCKED)
      await scheduleWeeklyDigest()
      setOn(true)
    } catch (e) {
      setError(formatError(e))
    }
  }
  return (
    <View className="gap-3">
      <SectionTitle>Weekly digest</SectionTitle>
      <Card className="gap-3" tone="surface">
        <Text className="font-body text-sm leading-5 text-muted">
          Every Sunday at 18:00: your league place, your practice results, the week’s biggest movers and which themes led.
        </Text>
        <Button
          disabled={on === null}
          icon={on ? 'notifications-off-outline' : 'notifications-outline'}
          label={on ? 'Turn off the Sunday reminder' : 'Remind me on Sundays'}
          onPress={() => void toggle()}
          size="md"
          variant="secondary"
        />
      </Card>
      {error ? <FindingRow detail={error} level="warn" title="Reminder not set" /> : null}
    </View>
  )
}

const PRESETS = [-25, -10, 10, 25]

export function NewAlertScreen({ mint }: { mint: string }) {
  const router = useRouter()
  const { mutedColor } = useTheme()
  const token = useToken(mint)
  const t = token.data?.token
  const [direction, setDirection] = useState<'above' | 'below'>('above')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const now = t?.priceUsd ?? null
  const target = Number(text.replace(',', '.'))
  const valid = Number.isFinite(target) && target > 0
  const change = useMemo(() => (now && valid ? ((target - now) / now) * 100 : null), [now, target, valid])
  const wrongSide = change !== null && ((direction === 'above' && change <= 0) || (direction === 'below' && change >= 0))

  function preset(p: number) {
    if (!now) return
    setDirection(p > 0 ? 'above' : 'below')
    setText(String(Number((now * (1 + p / 100)).toPrecision(4))))
    setError(null)
  }

  async function save() {
    if (!t || !valid) return
    setSaving(true)
    setError(null)
    try {
      const allowed = await ensureNotificationPermission()
      addAlert({ mint, symbol: t.symbol, image: t.image, direction, targetUsd: target })
      await ensureAlertsTask().catch(() => undefined)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      if (!allowed) {
        setError(BLOCKED)
        return
      }
      router.back()
    } catch (e) {
      setError(formatError(e))
    } finally {
      setSaving(false)
    }
  }

  if (token.isError) return <ShellUiPage><ErrorState error={token.error} onRetry={() => void token.refetch()} /></ShellUiPage>
  if (!t) return <ShellUiPage><LoadingRows rows={3} /></ShellUiPage>

  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'New price alert' }} />
      <View className="flex-row items-center gap-3">
        <TokenAvatar size={44} symbol={t.symbol} uri={t.image} />
        <View className="flex-1 gap-0.5">
          <Text className="font-body-semibold text-lg text-foreground">{t.symbol}</Text>
          <Text className="font-body text-sm text-muted">Now {price(now)} on CoinGecko</Text>
        </View>
      </View>

      <Segmented
        onChange={(d) => {
          setDirection(d)
          setError(null)
        }}
        options={[
          { value: 'above', label: 'Goes above', icon: 'trending-up' },
          { value: 'below', label: 'Falls below', icon: 'trending-down' },
        ]}
        value={direction}
      />

      <View className="gap-3">
        <View className="flex-row items-center gap-2 rounded-2xl border border-border bg-surface px-4">
          <Text className="font-body-medium text-xl text-muted">$</Text>
          <TextInput
            accessibilityLabel="Alert price in US dollars"
            className="flex-1 py-3.5 font-body-medium text-xl text-foreground"
            inputMode="decimal"
            keyboardType="decimal-pad"
            maxLength={20}
            onChangeText={(v) => {
              setText(v)
              setError(null)
            }}
            placeholder={now ? String(Number(now.toPrecision(4))) : '0'}
            placeholderTextColor={mutedColor}
            selectionColor={mutedColor}
            style={{ fontVariant: ['tabular-nums'] }}
            value={text}
          />
          {change !== null ? <Text className="font-body text-sm text-muted">{pct(change, { sign: true })}</Text> : null}
        </View>
        <View className="flex-row flex-wrap gap-2">
          {PRESETS.map((p) => (
            <Pill active={false} key={p} label={`${p > 0 ? '+' : ''}${p}%`} onPress={() => preset(p)} />
          ))}
        </View>
      </View>

      {wrongSide ? (
        <FindingRow
          detail={`${t.symbol} is already ${direction === 'above' ? 'above' : 'below'} that price, so the alert would fire straight away.`}
          level="info"
          title="Check the direction"
        />
      ) : null}
      {error ? <FindingRow detail={error} level="warn" title="Alert saved, but…" /> : null}

      <Button disabled={!valid} icon="notifications" label="Set alert" loading={saving} onPress={() => void save()} />
      <View className="flex-row items-center gap-1.5">
        <Ionicons color={mutedColor} name="information-circle-outline" size={14} />
        <Text className="flex-1 font-body text-xs leading-4 text-muted">
          Prices come from CoinGecko. Android checks about every 15 minutes in the background, and may wait longer to save battery.
        </Text>
      </View>
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}

