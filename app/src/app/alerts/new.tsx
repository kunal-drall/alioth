import { useLocalSearchParams } from 'expo-router'

import { NewAlertScreen } from '@/features/alioth/alerts-screen'

export default function NewAlert() {
  const { mint } = useLocalSearchParams<{ mint: string }>()
  return <NewAlertScreen mint={String(mint)} />
}
