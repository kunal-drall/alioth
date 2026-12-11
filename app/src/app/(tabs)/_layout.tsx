import { Tabs } from 'expo-router/js-tabs'

import { AliothTabBar, type TabMeta } from '@/features/alioth/ui/tab-bar'
import { useTheme } from '@/features/shell/data-access/use-theme'

const TABS: ({ name: string; title: string } & TabMeta)[] = [
  { name: 'index', title: 'Discover', icon: 'sparkles-outline', iconActive: 'sparkles' },
  { name: 'stocks', title: 'Stocks', icon: 'trending-up-outline', iconActive: 'trending-up' },
  { name: 'portfolio', title: 'Portfolio', icon: 'pie-chart-outline', iconActive: 'pie-chart' },
  { name: 'profile', title: 'You', icon: 'person-circle-outline', iconActive: 'person-circle' },
]

const META = Object.fromEntries(TABS.map((t) => [t.name, t]))

export default function TabsLayout() {
  const { backgroundColor } = useTheme()
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor }, tabBarHideOnKeyboard: true }}
      tabBar={(props) => <AliothTabBar {...props} meta={META} />}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />
      ))}
    </Tabs>
  )
}
