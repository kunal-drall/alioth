import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { cn } from 'heroui-native/utils'
import type { ComponentProps } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated'

import { useTheme } from '@/features/shell/data-access/use-theme'

type IconName = ComponentProps<typeof Ionicons>['name']

export type TabMeta = { icon: IconName; iconActive: IconName }

/**
 * A floating bar: the chosen tab opens into a white capsule with its name,
 * the others stay as quiet icons.
 */
export function AliothTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  meta,
}: BottomTabBarProps & { meta: Record<string, TabMeta> }) {
  const { colors } = useTheme()
  return (
    <View style={{ backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 12), paddingTop: 6 }}>
      <View
        accessibilityRole="tablist"
        className="mx-6 flex-row items-center justify-between rounded-full border border-border bg-surface p-1.5"
      >
        {state.routes.map((route, index) => {
          const focused = index === state.index
          const options = descriptors[route.key]?.options
          const label = options?.title ?? route.name
          const icon = meta[route.name]
          return (
            <Animated.View
              key={route.key}
              layout={LinearTransition.springify().damping(20).stiffness(240)}
              style={{ flexGrow: focused ? 1 : 0 }}
            >
              <Pressable
                accessibilityLabel={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                className={cn(
                  'h-11 flex-row items-center justify-center gap-2 rounded-full',
                  focused ? 'bg-foreground px-4' : 'w-14',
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
                  color={focused ? colors.background : colors.muted}
                  name={(focused ? icon?.iconActive : icon?.icon) ?? 'ellipse'}
                  size={20}
                />
                {focused ? (
                  <Animated.View entering={FadeIn.duration(180)}>
                    <Text className="font-body-semibold text-sm text-background" numberOfLines={1}>
                      {label}
                    </Text>
                  </Animated.View>
                ) : null}
              </Pressable>
            </Animated.View>
          )
        })}
      </View>
    </View>
  )
}
