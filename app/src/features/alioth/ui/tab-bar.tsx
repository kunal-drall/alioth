import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { cn } from 'heroui-native/utils'
import type { ComponentProps } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { LinearTransition } from 'react-native-reanimated'

import { PALETTE, useTheme } from '@/features/shell/data-access/use-theme'

type IconName = ComponentProps<typeof Ionicons>['name']

export type TabMeta = { icon: IconName; iconActive: IconName }

/**
 * A floating pill: the chosen tab grows into a Starlight capsule with its name,
 * the others stay as icons.
 */
export function AliothTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  meta,
}: BottomTabBarProps & { meta: Record<string, TabMeta> }) {
  const { backgroundColor, isLight, mutedColor } = useTheme()
  return (
    <View style={{ backgroundColor, paddingBottom: Math.max(insets.bottom, 12), paddingTop: 8 }}>
      <View
        accessibilityRole="tablist"
        className={cn(
          'mx-5 flex-row items-center justify-between rounded-full p-1.5',
          isLight ? 'bg-sky' : 'bg-surface',
        )}
      >
        {state.routes.map((route, index) => {
          const focused = index === state.index
          const options = descriptors[route.key]?.options
          const label = options?.title ?? route.name
          const icon = meta[route.name]
          return (
            <Animated.View
              key={route.key}
              layout={LinearTransition.springify().damping(18).stiffness(220)}
              style={{ flexGrow: focused ? 1 : 0 }}
            >
              <Pressable
                accessibilityLabel={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                className={cn(
                  'h-12 flex-row items-center justify-center gap-2 rounded-full',
                  focused ? 'bg-star px-4' : 'w-14',
                )}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
                  if (!focused && !event.defaultPrevented) {
                    void Haptics.selectionAsync().catch(() => undefined)
                    navigateToTab(route.key)
                  }
                }}
              >
                <Ionicons
                  color={focused ? PALETTE.sky : isLight ? PALETTE.lilac : mutedColor}
                  name={(focused ? icon?.iconActive : icon?.icon) ?? 'ellipse'}
                  size={21}
                />
                {focused ? (
                  <Text className="font-body-extrabold text-sm text-sky" numberOfLines={1}>
                    {label}
                  </Text>
                ) : null}
              </Pressable>
            </Animated.View>
          )
        })}
      </View>
    </View>
  )
}
