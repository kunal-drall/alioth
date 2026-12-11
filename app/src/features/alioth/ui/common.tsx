import Ionicons from '@expo/vector-icons/Ionicons'
import { Skeleton } from 'heroui-native/skeleton'
import { cn } from 'heroui-native/utils'
import { useState, type ReactNode } from 'react'
import { Image, Linking, Pressable, Text, View } from 'react-native'

import type { FindingLevel } from '@/features/alioth/api'
import { COINGECKO_API_URL, logoUri } from '@/features/alioth/config'
import { changeTone, pct } from '@/features/alioth/format'
import { Button, PressableScale } from '@/features/alioth/ui/kit'
import { useTheme } from '@/features/shell/data-access/use-theme'

/** Required on every screen that shows CoinGecko data. */
export function CoinGeckoAttribution({ className }: { className?: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      className={cn('flex-row items-center justify-center gap-1.5 py-3', className)}
      onPress={() => void Linking.openURL(COINGECKO_API_URL)}
    >
      <Ionicons color="#8DC63F" name="leaf" size={12} />
      <Text className="font-body text-xs text-muted">
        Data provided by <Text className="font-body-medium text-foreground underline">CoinGecko API</Text>
      </Text>
    </Pressable>
  )
}

export function ChangeText({ value, className }: { value: number | null | undefined; className?: string }) {
  const tone = changeTone(value)
  return (
    <Text
      className={cn(
        'font-body-medium',
        tone === 'up' ? 'text-success' : tone === 'down' ? 'text-danger' : 'text-muted',
        className,
      )}
      style={{ fontVariant: ['tabular-nums'] }}
    >
      {pct(value)}
    </Text>
  )
}

export function TokenAvatar({
  uri,
  symbol,
  size = 40,
}: {
  uri: string | null | undefined
  symbol: string
  size?: number
}) {
  const { colors } = useTheme()
  const [failed, setFailed] = useState(false)
  if (uri && !failed) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        onError={() => setFailed(true)}
        source={{ uri: logoUri(uri) }}
        style={{ borderRadius: size / 2, height: size, width: size, backgroundColor: colors.raised }}
      />
    )
  }
  return (
    <View
      className="items-center justify-center rounded-full border border-border bg-surface-secondary"
      style={{ height: size, width: size }}
    >
      <Text className="font-body-semibold text-foreground" style={{ fontSize: size * 0.3 }}>
        {symbol.slice(0, 3).toUpperCase()}
      </Text>
    </View>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-3 pt-1">
      <Text accessibilityRole="header" className="flex-1 font-body-medium text-[17px] text-foreground">
        {children}
      </Text>
      {right}
    </View>
  )
}

export function Stat({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <View className={cn('min-w-[45%] flex-1 gap-1.5 rounded-3xl border border-border bg-surface p-4', className)}>
      <Text className="font-body text-[13px] text-muted">{label}</Text>
      {typeof value === 'string' ? (
        <Text className="font-body-medium text-base text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  )
}

const LEVEL_ICON: Record<FindingLevel, keyof typeof Ionicons.glyphMap> = {
  risk: 'alert',
  warn: 'warning-outline',
  info: 'information',
  ok: 'checkmark',
}

export function FindingRow({ level, title, detail }: { level: FindingLevel; title: string; detail: string }) {
  const { colors } = useTheme()
  const color =
    level === 'risk' ? colors.down : level === 'warn' ? colors.caution : level === 'ok' ? colors.up : colors.muted
  return (
    <View className="flex-row gap-3.5 py-3">
      <View className="mt-0.5 h-7 w-7 items-center justify-center rounded-full bg-surface-secondary">
        <Ionicons color={color} name={LEVEL_ICON[level]} size={15} />
      </View>
      <View className="flex-1 gap-1">
        <Text className="font-body-medium text-[15px] text-foreground">{title}</Text>
        <Text className="font-body text-sm leading-5 text-muted">{detail}</Text>
      </View>
    </View>
  )
}

export function LoadingRows({ rows = 6 }: { rows?: number }) {
  return (
    <View className="gap-2.5">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton className="h-16 w-full rounded-3xl bg-surface" key={i} />
      ))}
    </View>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { colors } = useTheme()
  const message = error instanceof Error ? error.message : 'Something went wrong.'
  return (
    <View className="items-center gap-3 rounded-3xl border border-border bg-surface p-6">
      <Ionicons color={colors.muted} name="cloud-offline-outline" size={24} />
      <Text className="text-center font-body text-[15px] leading-5 text-foreground">{message}</Text>
      {onRetry ? <Button label="Try again" onPress={onRetry} size="sm" variant="secondary" /> : null}
    </View>
  )
}

export function EmptyState({
  icon,
  title,
  detail,
  action,
}: {
  icon: keyof typeof Ionicons.glyphMap
  title: string
  detail?: string
  action?: ReactNode
}) {
  const { colors } = useTheme()
  return (
    <View className="items-center gap-2 rounded-3xl border border-border bg-surface px-6 py-9">
      <View className="mb-2 h-12 w-12 items-center justify-center rounded-full bg-surface-secondary">
        <Ionicons color={colors.foreground} name={icon} size={22} />
      </View>
      <Text className="text-center font-display text-[26px] leading-8 text-foreground">{title}</Text>
      {detail ? <Text className="text-center font-body text-sm leading-5 text-muted">{detail}</Text> : null}
      {action ? <View className="mt-3">{action}</View> : null}
    </View>
  )
}

export function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={cn(
        'rounded-full border px-4 py-2',
        active ? 'border-foreground bg-foreground' : 'border-separator bg-transparent',
      )}
      haptic
      onPress={onPress}
    >
      <Text className={cn('font-body-medium text-sm', active ? 'text-background' : 'text-foreground')}>{label}</Text>
    </PressableScale>
  )
}
