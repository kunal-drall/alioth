import { CameraView, useCameraPermissions } from 'expo-camera'
import { useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import * as Haptics from 'expo-haptics'
import { useRef, useState } from 'react'
import { Text, View } from 'react-native'

import { extractTokenAddress } from '@/features/alioth/format'

/** Scan any QR with a Solana token in it (address, Solana Pay link, explorer/DEX URL) and jump to its check. */
export function ScanScreen() {
  const router = useRouter()
  const [permission, requestPermission] = useCameraPermissions()
  const [message, setMessage] = useState<string | null>(null)
  const handled = useRef(false)

  if (!permission) return <View className="flex-1 bg-black" />

  if (!permission.granted) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white p-6 dark:bg-black">
        <Text className="text-center text-lg font-semibold text-neutral-900 dark:text-neutral-50">
          Scan a token to check it
        </Text>
        <Text className="text-center text-neutral-500">
          Alioth uses the camera only to read QR codes. Nothing is recorded or uploaded.
        </Text>
        <Button onPress={() => void requestPermission()}>Allow camera</Button>
      </View>
    )
  }

  return (
    <View className="flex-1 bg-black">
      <CameraView
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        facing="back"
        onBarcodeScanned={({ data }) => {
          if (handled.current) return
          const address = extractTokenAddress(data)
          if (!address) {
            setMessage('No Solana token address in that code.')
            return
          }
          handled.current = true
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
          router.replace({ pathname: '/token/[address]', params: { address } })
        }}
        style={{ flex: 1 }}
      />
      <View className="absolute bottom-12 left-6 right-6 items-center gap-2 rounded-2xl bg-black/70 p-4">
        <Text className="text-center font-semibold text-white">Point at a QR code with a token address</Text>
        <Text className="text-center text-sm text-neutral-300">
          {message ?? 'Works with addresses, Solana Pay links and explorer links.'}
        </Text>
      </View>
    </View>
  )
}
