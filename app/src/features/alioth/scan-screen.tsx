import { CameraView, useCameraPermissions } from 'expo-camera'
import { useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useRef, useState } from 'react'
import { Text, View } from 'react-native'

import { extractTokenAddress } from '@/features/alioth/format'
import { Button, Sparkle } from '@/features/alioth/ui/kit'
import { PALETTE } from '@/features/shell/data-access/use-theme'

const CORNER = 'absolute h-10 w-10 border-star'

/** Scan any QR with a Solana token in it (address, Solana Pay link, explorer/DEX URL) and jump to its check. */
export function ScanScreen() {
  const router = useRouter()
  const [permission, requestPermission] = useCameraPermissions()
  const [message, setMessage] = useState<string | null>(null)
  const handled = useRef(false)

  if (!permission) return <View className="flex-1 bg-sky" />

  if (!permission.granted) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background p-8">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-star">
          <Sparkle color={PALETTE.sky} size={34} />
        </View>
        <Text className="text-center font-display text-2xl text-foreground">Scan a token to check it</Text>
        <Text className="text-center font-body leading-5 text-muted">
          Alioth uses the camera only to read QR codes. Nothing is recorded or uploaded.
        </Text>
        <Button icon="camera" label="Allow camera" onPress={() => void requestPermission()} />
      </View>
    )
  }

  return (
    <View className="flex-1 bg-sky">
      <CameraView
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        facing="back"
        onBarcodeScanned={({ data }) => {
          if (handled.current) return
          const address = extractTokenAddress(data)
          if (!address) {
            setMessage('No Solana token address in that code. Try another one.')
            return
          }
          handled.current = true
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
          router.replace({ pathname: '/token/[address]', params: { address } })
        }}
        style={{ flex: 1 }}
      />
      <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
        <View className="h-64 w-64">
          <View className={`${CORNER} left-0 top-0 rounded-tl-3xl border-l-4 border-t-4`} />
          <View className={`${CORNER} right-0 top-0 rounded-tr-3xl border-r-4 border-t-4`} />
          <View className={`${CORNER} bottom-0 left-0 rounded-bl-3xl border-b-4 border-l-4`} />
          <View className={`${CORNER} bottom-0 right-0 rounded-br-3xl border-b-4 border-r-4`} />
        </View>
      </View>
      <View className="absolute bottom-12 left-5 right-5 gap-1.5 rounded-[28px] bg-sky/90 p-5">
        <Text className="text-center font-body-extrabold text-paper">Point at a QR code with a token in it</Text>
        <Text className={`text-center font-body text-sm ${message ? 'text-star' : 'text-lilac'}`}>
          {message ?? 'Works with token addresses, Solana Pay links and explorer links.'}
        </Text>
      </View>
    </View>
  )
}
