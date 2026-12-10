import { useLocalSearchParams } from 'expo-router'

import { TokenScreen } from '@/features/alioth/token-screen'

export default function Token() {
  const { address } = useLocalSearchParams<{ address: string }>()
  return <TokenScreen address={address} key={address} />
}
