import { useLocalSearchParams } from 'expo-router'

import { isChainId } from '@/features/alioth/chains'
import { ChainScreen } from '@/features/alioth/chain-screen'

export default function Chain() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <ChainScreen id={isChainId(id) ? id : 'solana'} key={id} />
}
