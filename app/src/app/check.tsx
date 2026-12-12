import { useLocalSearchParams } from 'expo-router'

import { CheckFromAnywhereScreen } from '@/features/alioth/check-from-anywhere-screen'

/**
 * alioth://check?q=<text>[&network=<chain>]: opened by "Check with Alioth" in another app's text menu or share sheet,
 * by a paste or a QR code in the app, and by links to Alioth's site (see +native-intent.ts).
 */
export default function Check() {
  const { q, network } = useLocalSearchParams<{ q?: string; network?: string }>()
  return (
    <CheckFromAnywhereScreen
      network={typeof network === 'string' ? network : undefined}
      text={typeof q === 'string' ? q : ''}
    />
  )
}
