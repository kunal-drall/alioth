import { useLocalSearchParams } from 'expo-router'

import { TokenScreen } from '@/features/alioth/token-screen'

export default function Token() {
  const { address, network } = useLocalSearchParams<{ address: string; network?: string }>()
  return <TokenScreen address={address} key={`${network ?? ''}:${address}`} network={network} />
}
