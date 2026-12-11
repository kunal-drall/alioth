import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { cn } from 'heroui-native/utils'
import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, Text, View, type LayoutChangeEvent, type PressableProps } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg'

import { PALETTE, useTheme } from '@/features/shell/data-access/use-theme'

type IconName = ComponentProps<typeof Ionicons>['name']

const SPRING = { damping: 20, stiffness: 300, mass: 0.6 }

/** Alioth's four-point star, the brand mark: white light on the night sky. Once per screen at most. */
export function Sparkle({ size = 16, color }: { size?: number; color?: string }) {
  const { isLight } = useTheme()
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M12 0c.9 6.6 5.4 11.1 12 12-6.6.9-11.1 5.4-12 12-.9-6.6-5.4-11.1-12-12C6.6 11.1 11.1 6.6 12 0Z"
        fill={color ?? (isLight ? PALETTE.royal : '#FFFFFF')}
      />
    </Svg>
  )
}

/**
 * The light at the top of a screen: royal blue fading through violet into the night.
 * Place it as the first child of a page; it sits behind everything and takes no space.
 */
export function SkyGlow({ height = 440 }: { height?: number }) {
  const { isLight } = useTheme()
  const id = useId().replace(/:/g, '')
  const a = isLight ? 0.16 : 0.62
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -20, right: -20, top: -60, height }}>
      <Svg height="100%" width="100%">
        <Defs>
          <LinearGradient id={`sky${id}`} x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor={PALETTE.royal} stopOpacity={a} />
            <Stop offset="0.5" stopColor={PALETTE.violet} stopOpacity={a * 0.28} />
            <Stop offset="1" stopColor={PALETTE.violet} stopOpacity={0} />
          </LinearGradient>
          <RadialGradient cx="78%" cy="8%" id={`orb${id}`} r="55%">
            <Stop offset="0" stopColor={PALETTE.ice} stopOpacity={isLight ? 0.25 : 0.22} />
            <Stop offset="1" stopColor={PALETTE.ice} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect fill={`url(#sky${id})`} height="100%" width="100%" />
        <Rect fill={`url(#orb${id})`} height="100%" width="100%" />
      </Svg>
    </View>
  )
}

/** A Pressable that gives a little under the thumb. */
export function PressableScale({
  children,
  className,
  haptic = false,
  onPress,
  pressedScale = 0.97,
  ...props
}: PressableProps & { className?: string; haptic?: boolean; pressedScale?: number; children: ReactNode }) {
  const scale = useSharedValue(1)
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }))
  return (
    <Animated.View style={animated}>
      <Pressable
        {...props}
        className={className}
        onPress={(e) => {
          if (haptic) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined)
          onPress?.(e)
        }}
        onPressIn={(e) => {
          scale.set(withSpring(pressedScale, SPRING))
          props.onPressIn?.(e)
        }}
        onPressOut={(e) => {
          scale.set(withSpring(1, SPRING))
          props.onPressOut?.(e)
        }}
      >
        {children}
      </Pressable>
    </Animated.View>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost'

const BUTTON: Record<ButtonVariant, { box: string; text: string }> = {
  // Paper on the night sky, ink on paper: the one solid, high-contrast thing on a screen.
  primary: { box: 'bg-foreground', text: 'text-background' },
  secondary: { box: 'border border-border bg-surface-secondary', text: 'text-foreground' },
  ghost: { box: 'border border-separator bg-transparent', text: 'text-foreground' },
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  size = 'lg',
  className,
  accessibilityLabel,
}: {
  label: string
  onPress: () => void
  variant?: ButtonVariant
  icon?: IconName
  loading?: boolean
  disabled?: boolean
  size?: 'lg' | 'md' | 'sm'
  className?: string
  accessibilityLabel?: string
}) {
  const { colors } = useTheme()
  const v = BUTTON[variant]
  const inactive = disabled || loading
  const ink = variant === 'primary' ? colors.background : colors.foreground
  const button = (
    <PressableScale
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: inactive }}
      className={cn(
        'flex-row items-center justify-center gap-2 rounded-full',
        size === 'lg' ? 'h-14 px-6' : size === 'md' ? 'h-11 px-5' : 'h-9 px-4',
        v.box,
        inactive && 'opacity-40',
      )}
      disabled={inactive}
      haptic
      onPress={onPress}
    >
      {loading ? (
        <ActivityIndicator color={ink} />
      ) : (
        <>
          {icon ? <Ionicons color={ink} name={icon} size={size === 'sm' ? 15 : 18} /> : null}
          <Text className={cn('font-body-semibold', size === 'lg' ? 'text-[16px]' : 'text-sm', v.text)}>{label}</Text>
        </>
      )}
    </PressableScale>
  )
  // Layout classes (flex-1, margins, self-*) go on a plain wrapper: PressableScale lays out an
  // Animated.View around the Pressable, so flex-1 on the Pressable itself collapses its height.
  return className ? <View className={className}>{button}</View> : button
}

type CardTone = 'surface' | 'raised' | 'outline' | 'glow'

const CARD: Record<CardTone, string> = {
  surface: 'border border-border bg-surface',
  raised: 'bg-surface-secondary',
  outline: 'border border-separator bg-transparent',
  glow: 'border border-border bg-surface',
}

/**
 * The one container. `glow` adds a blue-violet bloom in the top corner: keep it for the
 * single most important card on a screen. `edge` tints the border to carry a meaning (a verdict).
 */
export function Card({
  tone = 'surface',
  edge,
  className,
  children,
}: {
  tone?: CardTone
  edge?: string
  className?: string
  children: ReactNode
}) {
  return (
    <View
      className={cn('overflow-hidden rounded-3xl p-5', CARD[tone], className)}
      style={edge ? { borderColor: edge, borderWidth: 1 } : undefined}
    >
      {tone === 'glow' ? <Glow /> : null}
      {children}
    </View>
  )
}

function Glow() {
  const { isLight } = useTheme()
  const id = useId().replace(/:/g, '')
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: -120, top: -150, width: 380, height: 380 }}>
      <Svg height={380} width={380}>
        <Defs>
          <RadialGradient cx="50%" cy="50%" id={`g${id}`} r="50%">
            <Stop offset="0" stopColor={PALETTE.royal} stopOpacity={isLight ? 0.18 : 0.5} />
            <Stop offset="0.55" stopColor={PALETTE.violet} stopOpacity={isLight ? 0.06 : 0.16} />
            <Stop offset="1" stopColor={PALETTE.violet} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect fill={`url(#g${id})`} height={380} width={380} />
      </Svg>
    </View>
  )
}

/** Big title at the top of a tab, in place of a navigation header. */
export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-row items-end justify-between gap-3 pb-1" style={{ paddingTop: insets.top + 18 }}>
      <View className="flex-1 gap-1">
        <Text
          accessibilityRole="header"
          className="font-body-semibold text-[34px] leading-[40px] text-foreground"
          style={{ letterSpacing: -1.1 }}
        >
          {title}
        </Text>
        {subtitle ? <Text className="font-body text-[15px] leading-5 text-muted">{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  )
}

export function IconButton({
  icon,
  onPress,
  label,
  tone = 'surface',
}: {
  icon: IconName
  onPress: () => void
  label: string
  tone?: 'surface' | 'primary'
}) {
  const { colors } = useTheme()
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityRole="button"
      className={cn(
        'h-11 w-11 items-center justify-center rounded-full',
        tone === 'primary' ? 'bg-foreground' : 'border border-border bg-surface',
      )}
      haptic
      onPress={onPress}
    >
      <Ionicons color={tone === 'primary' ? colors.background : colors.foreground} name={icon} size={20} />
    </PressableScale>
  )
}

export type SegmentOption<T extends string> = { value: T; label: string; icon?: IconName }

/** Two or three choices with a thumb that slides to the chosen one. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  const { colors, isLight } = useTheme()
  const [width, setWidth] = useState(0)
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const thumbWidth = width > 0 ? (width - 8) / options.length : 0
  const x = useSharedValue(0)
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }))
  if (thumbWidth > 0) x.set(withSpring(index * thumbWidth, SPRING))

  return (
    <View
      accessibilityRole="tablist"
      className={cn(
        'h-11 flex-row rounded-full p-1',
        isLight ? 'bg-surface-secondary' : 'border border-border bg-surface',
        className,
      )}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      {thumbWidth > 0 ? (
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: 4,
              bottom: 4,
              left: 4,
              width: thumbWidth,
              borderRadius: 999,
              backgroundColor: colors.segment,
              borderColor: colors.hairline,
              borderWidth: isLight ? 1 : 0,
            },
            thumbStyle,
          ]}
        />
      ) : null}
      {options.map((o) => {
        const active = o.value === value
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full"
            key={o.value}
            onPress={() => {
              if (active) return
              void Haptics.selectionAsync().catch(() => undefined)
              onChange(o.value)
            }}
          >
            {o.icon ? <Ionicons color={active ? colors.foreground : colors.muted} name={o.icon} size={15} /> : null}
            <Text className={cn('font-body-medium text-sm', active ? 'text-foreground' : 'text-muted')}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** A quiet capsule: the colour lives in the text and arrow only. */
export function DeltaBadge({ text, tone }: { text: string; tone: 'up' | 'down' | 'flat' }) {
  const { colors } = useTheme()
  const color = tone === 'up' ? colors.up : tone === 'down' ? colors.down : colors.muted
  return (
    <View className="flex-row items-center gap-1 self-start rounded-full bg-surface-secondary px-2.5 py-1">
      {tone !== 'flat' ? <Ionicons color={color} name={tone === 'up' ? 'arrow-up' : 'arrow-down'} size={11} /> : null}
      <Text className="font-body-medium text-xs" style={{ color, fontVariant: ['tabular-nums'] }}>
        {text}
      </Text>
    </View>
  )
}

/** One label/value line of a receipt or a quote. */
export function LineItem({
  label,
  value,
  hint,
  strong = false,
}: {
  label: string
  value: ReactNode
  hint?: string
  strong?: boolean
}) {
  return (
    <View className="flex-row items-start justify-between gap-4 py-2.5">
      <View className="flex-1 gap-0.5">
        <Text className={cn('text-[15px]', strong ? 'font-body-medium text-foreground' : 'font-body text-muted')}>
          {label}
        </Text>
        {hint ? <Text className="font-body text-xs leading-4 text-muted">{hint}</Text> : null}
      </View>
      {typeof value === 'string' ? (
        <Text
          className={cn('text-foreground', strong ? 'font-body-semibold text-base' : 'font-body-medium text-[15px]')}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  )
}

export function Divider({ className }: { className?: string }) {
  return <View className={cn('h-px bg-border', className)} />
}

/**
 * A big figure: money, a price, an amount. Tight tracking, and the decimals step back
 * ("$12,680" bright, ".42" dimmed) so the number reads at a glance.
 */
export function Figure({ children, size = 48, className }: { children: string; size?: number; className?: string }) {
  // Only a trailing decimal part steps back: "$12,680.42" yes, "1.23M BONK" no.
  const m = /^(.*\d)(\.\d+)()$/.exec(children)
  return (
    <Text
      adjustsFontSizeToFit
      className={cn('font-display text-foreground', className)}
      numberOfLines={1}
      style={{ fontSize: size, lineHeight: size * 1.12, letterSpacing: -size * 0.035, fontVariant: ['tabular-nums'] }}
    >
      {m ? (
        <>
          {m[1]}
          <Text className="text-muted">{m[2]}</Text>
          {m[3]}
        </>
      ) : (
        children
      )}
    </Text>
  )
}
