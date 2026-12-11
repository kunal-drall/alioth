import { useLocalSearchParams } from 'expo-router'

import { AddMoneyScreen } from '@/features/alioth/add-money-screen'

export default function AddMoney() {
  const { asset } = useLocalSearchParams<{ asset?: string }>()
  return <AddMoneyScreen initialAsset={asset === 'SOL' ? 'SOL' : 'USDC'} />
}
