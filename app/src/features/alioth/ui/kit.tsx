import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { cn } from 'heroui-native/utils'
import { useState, type ComponentProps, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, Text, View, type LayoutChangeEvent, type PressableProps } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { PALETTE } from '@/features/shell/data-access/use-theme'

type IconName = ComponentProps<typeof Ionicons>['name']

const SPRING = { damping: 18, stiffness: 320, mass: 0.6 }

/** Alioth's four-point star: the brand mark, also used to mark the thing that matters on a screen. */
export function Sparkle({ size = 18, color = PALETTE.star }: { size?: number; color?: string }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M12 0c.9 6.6 5.4 11.1 12 12-6.6.9-11.1 5.4-12 12-.9-6.6-5.4-11.1-12-12C6.6 11.1 11.1 6.6 12 0Z"
        fill={color}
      />
    </Svg>
  )
}

/** A Pressable that gives a little under the thumb. */
export function PressableScale({
  children,
  className,
  haptic = false,
  onPress,
  pressedScale = 0.96,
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

type ButtonVariant = 'star' | 'soft' | 'ghost' | 'ink'

const BUTTON: Record<ButtonVariant, { box: string; text: string; spinner: string }> = {
  star: { box: 'bg-star', text: 'text-sky', spinner: PALETTE.sky },
  ink: { box: 'bg-foreground', text: 'text-background', spinner: PALETTE.star },
  soft: { box: 'bg-surface-secondary', text: 'text-foreground', spinner: PALETTE.lilac },
  ghost: { box: 'border border-separator bg-transparent', text: 'text-foreground', spinner: PALETTE.lilac },
}

export function Button({
  label,
  onPress,
  variant = 'star',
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
  const v = BUTTON[variant]
  const inactive = disabled || loading
  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: inactive }}
      className={cn(
        'flex-row items-center justify-center gap-2 rounded-full',
        size === 'lg' ? 'h-14 px-6' : size === 'md' ? 'h-11 px-5' : 'h-9 px-4',
        v.box,
        inactive && 'opacity-50',
        className,
      )}
      disabled={inactive}
      haptic
      onPress={onPress}
    >
      {loading ? (
        <ActivityIndicator color={v.spinner} />
      ) : (
        <>
          {icon ? (
            <Ionicons color={variant === 'star' ? PALETTE.sky : undefined} name={icon} size={size === 'sm' ? 16 : 19} />
          ) : null}
          <Text className={cn('font-body-extrabold', size === 'lg' ? 'text-base' : 'text-sm', v.text)}>{label}</Text>
        </>
      )}
    </PressableScale>
  )
}

type CardTone = 'surface' | 'sunken' | 'star' | 'mint' | 'ember' | 'bloom' | 'lilac'

const CARD: Record<CardTone, string> = {
  surface: 'bg-surface',
  sunken: 'bg-surface-secondary',
  star: 'bg-star',
  mint: 'bg-mint',
  ember: 'bg-ember',
  bloom: 'bg-bloom',
  lilac: 'bg-lilac',
}

/** Coloured tones (star, mint, ember, bloom, lilac) always carry Sky ink, in both themes. */
export function Card({
  tone = 'surface',
  className,
  children,
}: {
  tone?: CardTone
  className?: string
  children: ReactNode
}) {
  return <View className={cn('rounded-[28px] p-5', CARD[tone], className)}>{children}</View>
}

export function isInkTone(tone: CardTone) {
  return tone !== 'surface' && tone !== 'sunken'
}

/** Big title at the top of a tab, in place of a navigation header. */
export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-row items-end justify-between gap-3 pb-2" style={{ paddingTop: insets.top + 14 }}>
      <View className="flex-1 gap-1">
        <Text accessibilityRole="header" className="font-display text-[34px] leading-[38px] text-foreground">
          {title}
        </Text>
        {subtitle ? <Text className="font-body text-sm text-muted">{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  )
}

export function IconButton({
  icon,
  onPress,
  label,
  tone = 'soft',
}: {
  icon: IconName
  onPress: () => void
  label: string
  tone?: 'soft' | 'star'
}) {
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityRole="button"
      className={cn('h-12 w-12 items-center justify-center rounded-full', tone === 'star' ? 'bg-star' : 'bg-surface')}
      haptic
      onPress={onPress}
    >
      <Ionicons color={tone === 'star' ? PALETTE.sky : PALETTE.lilac} name={icon} size={22} />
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
      className={cn('h-12 flex-row rounded-full bg-surface p-1', className)}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      {thumbWidth > 0 ? (
        <Animated.View
          style={[
            { position: 'absolute', top: 4, bottom: 4, left: 4, width: thumbWidth, borderRadius: 999 },
            { backgroundColor: PALETTE.star },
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
            {o.icon ? <Ionicons color={active ? PALETTE.sky : PALETTE.lilac} name={o.icon} size={16} /> : null}
            <Text className={cn('font-body-bold text-sm', active ? 'text-sky' : 'text-muted')}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** A rounded label: Mint for up, Ember for down. */
export function DeltaBadge({ text, tone }: { text: string; tone: 'up' | 'down' | 'flat' }) {
  return (
    <View
      className={cn(
        'flex-row items-center gap-1 self-start rounded-full px-2.5 py-1',
        tone === 'up' ? 'bg-mint' : tone === 'down' ? 'bg-ember' : 'bg-surface-secondary',
      )}
    >
      {tone !== 'flat' ? (
        <Ionicons color={PALETTE.sky} name={tone === 'up' ? 'arrow-up' : 'arrow-down'} size={12} />
      ) : null}
      <Text className={cn('font-body-extrabold text-xs', tone === 'flat' ? 'text-muted' : 'text-sky')}>{text}</Text>
    </View>
  )
}

/** One label/value line of a receipt or a quote. */
export function LineItem({
  label,
  value,
  hint,
  strong = false,
  ink = false,
}: {
  label: string
  value: ReactNode
  hint?: string
  strong?: boolean
  ink?: boolean
}) {
  return (
    <View className="flex-row items-start justify-between gap-4 py-2">
      <View className="flex-1 gap-0.5">
        <Text className={cn(strong ? 'font-body-bold' : 'font-body', 'text-sm', ink ? 'text-sky' : 'text-foreground')}>
          {label}
        </Text>
        {hint ? <Text className={cn('font-body text-xs', ink ? 'text-sky/70' : 'text-muted')}>{hint}</Text> : null}
      </View>
      {typeof value === 'string' ? (
        <Text
          className={cn(
            strong ? 'font-body-extrabold text-base' : 'font-body-semibold text-sm',
            ink ? 'text-sky' : 'text-foreground',
          )}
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

export function Divider({ ink = false }: { ink?: boolean }) {
  return <View className={cn('h-px', ink ? 'bg-sky/20' : 'bg-border')} />
}
