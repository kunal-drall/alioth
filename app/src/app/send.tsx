import { useLocalSearchParams } from 'expo-router'

import { SendScreen } from '@/features/alioth/send-screen'

export default function Send() {
  const { mint } = useLocalSearchParams<{ mint?: string }>()
  return <SendScreen mint={typeof mint === 'string' ? mint : undefined} />
}
