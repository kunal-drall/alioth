import '../global.css'

import { BricolageGrotesque_600SemiBold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque'
import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router/stack'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { useTheme } from '@/features/shell/data-access/use-theme'

void SplashScreen.preventAutoHideAsync().catch(() => undefined)

export default function Layout() {
  const [loaded, error] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_800ExtraBold,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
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
      <Stack.Screen name="cluster" options={{ title: 'Network' }} />
    </Stack>
  )
}
