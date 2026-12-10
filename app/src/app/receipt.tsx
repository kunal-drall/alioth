import { useLocalSearchParams } from 'expo-router'

import { ReceiptScreen, type ReceiptParams } from '@/features/alioth/receipt-screen'

export default function Receipt() {
  const params = useLocalSearchParams<ReceiptParams>()
  return <ReceiptScreen {...params} mode={params.mode === 'real' ? 'real' : 'practice'} />
}
