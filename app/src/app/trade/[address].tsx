import { useLocalSearchParams } from 'expo-router'

import { TradeScreen } from '@/features/alioth/trade-screen'

export default function Trade() {
  const { address, side } = useLocalSearchParams<{ address: string; side?: string }>()
  return <TradeScreen address={address} side={side === 'sell' ? 'sell' : 'buy'} />
}
