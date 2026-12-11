import { useLocalSearchParams } from 'expo-router'

import { ThemeScreen } from '@/features/alioth/theme-screen'

export default function Theme() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <ThemeScreen id={id} />
}
