import { useLocalSearchParams } from 'expo-router'

import { WalletScreen } from '@/features/alioth/wallet-screen'

/** Any Solana or EVM wallet, opened from a shared address, a paste, a QR code or a link to Alioth's site. */
export default function Wallet() {
  const { address } = useLocalSearchParams<{ address: string }>()
  return <WalletScreen address={address} key={address} />
}
