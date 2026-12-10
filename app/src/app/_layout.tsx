import '../global.css'

import { Stack } from 'expo-router/stack'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { useTheme } from '@/features/shell/data-access/use-theme'

export default function Layout() {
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
      <Stack.Screen name="token/[address]" options={{ title: 'Token' }} />
      <Stack.Screen name="trade/[address]" options={{ title: 'Trade' }} />
      <Stack.Screen name="receipt" options={{ title: 'Receipt', headerBackVisible: false, gestureEnabled: false }} />
      <Stack.Screen name="scan" options={{ title: 'Scan', presentation: 'fullScreenModal', headerShown: true }} />
      <Stack.Screen name="stock/[id]" options={{ title: 'Stock' }} />
      <Stack.Screen name="cluster" options={{ title: 'Network' }} />
    </Stack>
  )
}
