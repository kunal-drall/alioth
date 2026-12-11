import Ionicons from '@expo/vector-icons/Ionicons'
import { Skeleton } from 'heroui-native/skeleton'
import { cn } from 'heroui-native/utils'
import { useState, type ReactNode } from 'react'
import { Image, Linking, Pressable, Text, View } from 'react-native'

import type { FindingLevel } from '@/features/alioth/api'
import { COINGECKO_API_URL } from '@/features/alioth/config'
import { changeTone, pct } from '@/features/alioth/format'
import { Button, PressableScale, Sparkle } from '@/features/alioth/ui/kit'
import { PALETTE } from '@/features/shell/data-access/use-theme'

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
        Data provided by <Text className="font-body-bold text-foreground underline">CoinGecko API</Text>
      </Text>
    </Pressable>
  )
}

export function ChangeText({ value, className }: { value: number | null | undefined; className?: string }) {
  const tone = changeTone(value)
  return (
    <Text
      className={cn(
        'font-body-bold',
        tone === 'up' ? 'text-success' : tone === 'down' ? 'text-danger' : 'text-muted',
        className,
      )}
      style={{ fontVariant: ['tabular-nums'] }}
    >
      {pct(value)}
    </Text>
  )
}

// Fallback avatars rotate through the palette so a list of unknown tokens still reads as distinct.
const AVATAR_TONES = [PALETTE.lilac, PALETTE.bloom, PALETTE.mint, PALETTE.star]

export function TokenAvatar({
  uri,
  symbol,
  size = 40,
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
        style={{ borderRadius: size / 2, height: size, width: size, backgroundColor: PALETTE.twilight }}
      />
    )
  }
  const tone = AVATAR_TONES[(symbol.charCodeAt(0) || 0) % AVATAR_TONES.length]
  return (
    <View
      className="items-center justify-center rounded-full"
      style={{ height: size, width: size, backgroundColor: tone }}
    >
      <Text className="font-display text-sky" style={{ fontSize: size * 0.32 }}>
        {symbol.slice(0, 3).toUpperCase()}
      </Text>
    </View>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text accessibilityRole="header" className="flex-1 font-display text-xl text-foreground">
        {children}
      </Text>
      {right}
    </View>
  )
}

export function Stat({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <View className={cn('min-w-[45%] flex-1 gap-1 rounded-3xl bg-surface p-4', className)}>
      <Text className="font-body text-xs text-muted">{label}</Text>
      {typeof value === 'string' ? (
        <Text className="font-body-extrabold text-base text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  )
}

const LEVEL_STYLE: Record<FindingLevel, { icon: keyof typeof Ionicons.glyphMap; bg: string }> = {
  risk: { icon: 'alert', bg: PALETTE.ember },
  warn: { icon: 'warning', bg: '#FFB547' },
  info: { icon: 'information', bg: PALETTE.lilac },
  ok: { icon: 'checkmark', bg: PALETTE.mint },
}

export function FindingRow({ level, title, detail }: { level: FindingLevel; title: string; detail: string }) {
  const s = LEVEL_STYLE[level]
  return (
    <View className="flex-row gap-3 py-2.5">
      <View className="mt-0.5 h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: s.bg }}>
        <Ionicons color={PALETTE.sky} name={s.icon} size={16} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="font-body-bold text-[15px] text-foreground">{title}</Text>
        <Text className="font-body text-sm leading-5 text-muted">{detail}</Text>
      </View>
    </View>
  )
}

export function LoadingRows({ rows = 6 }: { rows?: number }) {
  return (
    <View className="gap-3">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton className="h-16 w-full rounded-3xl bg-surface" key={i} />
      ))}
    </View>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.'
  return (
    <View className="items-center gap-3 rounded-[28px] bg-surface p-6">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-surface-secondary">
        <Ionicons color={PALETTE.lilac} name="cloud-offline-outline" size={24} />
      </View>
      <Text className="text-center font-body text-foreground">{message}</Text>
      {onRetry ? <Button label="Try again" onPress={onRetry} size="sm" variant="soft" /> : null}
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
  return (
    <View className="items-center gap-2 rounded-[28px] bg-surface px-6 py-8">
      <View className="mb-1 h-14 w-14 items-center justify-center rounded-full bg-surface-secondary">
        <Ionicons color={PALETTE.lilac} name={icon} size={26} />
      </View>
      <Text className="text-center font-display text-lg text-foreground">{title}</Text>
      {detail ? <Text className="text-center font-body text-sm leading-5 text-muted">{detail}</Text> : null}
      {action ? <View className="mt-2">{action}</View> : null}
    </View>
  )
}

export function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={cn('flex-row items-center gap-1.5 rounded-full px-4 py-2.5', active ? 'bg-star' : 'bg-surface')}
      haptic
      onPress={onPress}
    >
      {active ? <Sparkle color={PALETTE.sky} size={11} /> : null}
      <Text className={cn('font-body-bold text-sm', active ? 'text-sky' : 'text-foreground')}>{label}</Text>
    </PressableScale>
  )
}
