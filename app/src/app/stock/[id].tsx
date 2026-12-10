import { useLocalSearchParams } from 'expo-router'

import { StockScreen } from '@/features/alioth/stocks-screen'

export default function Stock() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <StockScreen id={id} />
}
