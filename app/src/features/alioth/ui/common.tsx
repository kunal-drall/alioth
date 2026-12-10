import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import { Skeleton } from 'heroui-native/skeleton'
import { cn } from 'heroui-native/utils'
import { useState, type ReactNode } from 'react'
import { Image, Linking, Pressable, Text, View } from 'react-native'

import { COINGECKO_API_URL } from '@/features/alioth/config'
import { changeTone, pct } from '@/features/alioth/format'
import type { FindingLevel } from '@/features/alioth/api'

/** Required on every screen that shows CoinGecko data. */
export function CoinGeckoAttribution({ className }: { className?: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      className={cn('flex-row items-center justify-center gap-1 py-3', className)}
      onPress={() => void Linking.openURL(COINGECKO_API_URL)}
    >
      <Ionicons color="#8DC63F" name="leaf" size={12} />
      <Text className="text-xs text-neutral-500">
        Data provided by <Text className="font-semibold text-neutral-400 underline">CoinGecko API</Text>
      </Text>
    </Pressable>
  )
}

export function ChangeText({ value, className }: { value: number | null | undefined; className?: string }) {
  const tone = changeTone(value)
  return (
    <Text
      className={cn(
        'font-medium',
        tone === 'up' ? 'text-emerald-500' : tone === 'down' ? 'text-rose-500' : 'text-neutral-500',
        className,
      )}
    >
      {pct(value)}
    </Text>
  )
}

export function TokenAvatar({
  uri,
  symbol,
  size = 36,
}: {
  uri: string | null | undefined
  symbol: string
  size?: number
}) {
  const [failed, setFailed] = useState(false)
  if (uri && !failed) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        onError={() => setFailed(true)}
        source={{ uri }}
        style={{ borderRadius: size / 2, height: size, width: size, backgroundColor: '#1f2937' }}
      />
    )
  }
  return (
    <View className="items-center justify-center rounded-full bg-neutral-800" style={{ height: size, width: size }}>
      <Text className="text-xs font-bold text-neutral-300">{symbol.slice(0, 3).toUpperCase()}</Text>
    </View>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-lg font-bold text-neutral-900 dark:text-neutral-50">{children}</Text>
      {right}
    </View>
  )
}

export function Stat({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <View className={cn('min-w-[45%] flex-1 gap-1 rounded-2xl bg-neutral-100 p-3 dark:bg-neutral-900', className)}>
      <Text className="text-xs text-neutral-500">{label}</Text>
      {typeof value === 'string' ? (
        <Text className="text-base font-semibold text-neutral-900 dark:text-neutral-50">{value}</Text>
      ) : (
        value
      )}
    </View>
  )
}

const LEVEL_STYLE: Record<FindingLevel, { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  risk: { icon: 'alert-circle', color: '#F43F5E' },
  warn: { icon: 'warning', color: '#F59E0B' },
  info: { icon: 'information-circle', color: '#60A5FA' },
  ok: { icon: 'checkmark-circle', color: '#10B981' },
}

export function FindingRow({ level, title, detail }: { level: FindingLevel; title: string; detail: string }) {
  const s = LEVEL_STYLE[level]
  return (
    <View className="flex-row gap-3 py-2">
      <Ionicons color={s.color} name={s.icon} size={20} style={{ marginTop: 1 }} />
      <View className="flex-1 gap-0.5">
        <Text className="font-semibold text-neutral-900 dark:text-neutral-50">{title}</Text>
        <Text className="text-sm leading-5 text-neutral-500">{detail}</Text>
      </View>
    </View>
  )
}

export function LoadingRows({ rows = 6 }: { rows?: number }) {
  return (
    <View className="gap-3">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton className="h-14 w-full rounded-2xl" key={i} />
      ))}
    </View>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.'
  return (
    <View className="items-center gap-3 rounded-2xl bg-neutral-100 p-5 dark:bg-neutral-900">
      <Ionicons color="#F59E0B" name="cloud-offline-outline" size={28} />
      <Text className="text-center text-neutral-600 dark:text-neutral-300">{message}</Text>
      {onRetry ? (
        <Button onPress={onRetry} size="sm" variant="outline">
          Try again
        </Button>
      ) : null}
    </View>
  )
}

export function EmptyState({
  icon,
  title,
  detail,
}: {
  icon: keyof typeof Ionicons.glyphMap
  title: string
  detail?: string
}) {
  return (
    <View className="items-center gap-2 rounded-2xl bg-neutral-100 p-6 dark:bg-neutral-900">
      <Ionicons color="#737373" name={icon} size={28} />
      <Text className="text-center font-semibold text-neutral-800 dark:text-neutral-100">{title}</Text>
      {detail ? <Text className="text-center text-sm text-neutral-500">{detail}</Text> : null}
    </View>
  )
}

export function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={cn(
        'rounded-full border px-3.5 py-2',
        active ? 'border-blue-500 bg-blue-500/15' : 'border-neutral-200 bg-transparent dark:border-neutral-800',
      )}
      onPress={onPress}
    >
      <Text className={cn('text-sm font-medium', active ? 'text-blue-500' : 'text-neutral-600 dark:text-neutral-300')}>
        {label}
      </Text>
    </Pressable>
  )
}
