import '../global.css'

import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold } from '@expo-google-fonts/geist'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router/stack'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'

import { useAlertWatcher } from '@/features/alioth/alerts/use-alert-watcher'
import { useWidgetRefresh } from '@/features/alioth/widget/use-widget-refresh'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { useTheme } from '@/features/shell/data-access/use-theme'

void SplashScreen.preventAutoHideAsync().catch(() => undefined)

// A link that starts the app (Check with Alioth, alioth.fun, the widget) opens its screen on top of the tabs,
// so Back goes to Alioth's home instead of leaving the user on a lone screen.
export const unstable_settings = { anchor: '(tabs)' }

export default function Layout() {
  const [loaded, error] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
  })
  const ready = loaded || !!error

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined)
  }, [ready])

  // If a font fails to load, carry on with the system font rather than holding the splash screen.
  if (!ready) return null

  return (
    <AppProviders>
      <RootStack />
    </AppProviders>
  )
}

function RootStack() {
  const { backgroundColor, navigationHeaderOptions } = useTheme()
  useAlertWatcher()
  useWidgetRefresh()
  return (
    <Stack
      screenOptions={{
        ...navigationHeaderOptions,
        contentStyle: { backgroundColor },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="token/[address]" options={{ title: '' }} />
      <Stack.Screen name="trade/[address]" options={{ title: '' }} />
      <Stack.Screen name="receipt" options={{ title: '', headerBackVisible: false, gestureEnabled: false }} />
      <Stack.Screen
        name="scan"
        options={{ title: 'Scan a token', presentation: 'fullScreenModal', headerShown: true }}
      />
      <Stack.Screen name="stock/[id]" options={{ title: '' }} />
      <Stack.Screen name="theme/[id]" options={{ title: '' }} />
      <Stack.Screen name="chain/[id]" options={{ title: '' }} />
      <Stack.Screen name="wallet/[address]" options={{ title: '' }} />
      <Stack.Screen name="check" options={{ title: 'Check with Alioth' }} />
      <Stack.Screen name="league" options={{ title: 'Weekly league' }} />
      <Stack.Screen name="earn" options={{ title: 'Earn' }} />
      <Stack.Screen name="add-money" options={{ title: 'Add money' }} />
      <Stack.Screen name="send" options={{ title: 'Send' }} />
      <Stack.Screen name="receive" options={{ title: 'Receive' }} />
      <Stack.Screen name="alerts/index" options={{ title: 'Price alerts' }} />
      <Stack.Screen name="alerts/new" options={{ title: 'New price alert' }} />
      <Stack.Screen name="digest" options={{ title: 'Your week' }} />
      <Stack.Screen name="export" options={{ title: 'Export trades' }} />
      <Stack.Screen name="fees" options={{ title: 'Fees' }} />
      <Stack.Screen name="trust" options={{ title: 'Trust and privacy' }} />
      <Stack.Screen name="autopilot/index" options={{ title: 'Autopilot' }} />
      <Stack.Screen name="autopilot/[id]" options={{ title: '' }} />
      <Stack.Screen name="cluster" options={{ title: 'Network' }} />
    </Stack>
  )
}
