import { useLocalSearchParams } from 'expo-router'

import { CheckFromAnywhereScreen } from '@/features/alioth/check-from-anywhere-screen'

/** alioth://check?q=<text>: opened by "Check with Alioth" in another app's text menu or share sheet. */
export default function Check() {
  const { q } = useLocalSearchParams<{ q?: string }>()
  return <CheckFromAnywhereScreen text={typeof q === 'string' ? q : ''} />
}
