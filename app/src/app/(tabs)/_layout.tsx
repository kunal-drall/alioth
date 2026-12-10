import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import type { ComponentProps } from 'react'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

type IconName = ComponentProps<typeof Ionicons>['name']

const TABS: { name: string; title: string; icon: IconName; iconActive: IconName; header: string }[] = [
  { name: 'index', title: 'Discover', icon: 'compass-outline', iconActive: 'compass', header: 'Alioth' },
  { name: 'stocks', title: 'Stocks', icon: 'trending-up-outline', iconActive: 'trending-up', header: 'Stocks' },
  { name: 'portfolio', title: 'Portfolio', icon: 'pie-chart-outline', iconActive: 'pie-chart', header: 'Portfolio' },
  { name: 'profile', title: 'Profile', icon: 'person-circle-outline', iconActive: 'person-circle', header: 'Profile' },
]

export default function TabsLayout() {
  const { backgroundColor, foregroundColor, isDark, mutedColor, navigationHeaderOptions, tintColor } = useTheme()
  return (
    <Tabs
      screenOptions={{
        ...navigationHeaderOptions,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: tintColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarStyle: { backgroundColor, borderTopColor: isDark ? '#1F2937' : '#E5E7EB' },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            headerTitle: () => (
              <ShellUiHeaderTitle
                foregroundColor={foregroundColor}
                icon={t.iconActive}
                tintColor={tintColor}
                title={t.header}
              />
            ),
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons color={color as string} name={focused ? t.iconActive : t.icon} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  )
}
