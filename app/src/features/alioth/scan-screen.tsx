import { CameraView, useCameraPermissions } from 'expo-camera'
import { useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useRef, useState } from 'react'
import { Linking, Text, View } from 'react-native'

import { extractAddress } from '@/features/alioth/format'
import { Button, Sparkle } from '@/features/alioth/ui/kit'
import { PALETTE } from '@/features/shell/data-access/use-theme'

const CORNER = 'absolute h-10 w-10 border-white'

/** Scan any QR with a Solana token in it (address, Solana Pay link, explorer/DEX URL) and jump to its check. */
export function ScanScreen() {
  const router = useRouter()
  const [permission, requestPermission] = useCameraPermissions()
  const [message, setMessage] = useState<string | null>(null)
  const handled = useRef(false)

  if (!permission) return <View className="flex-1 bg-night" />

  if (!permission.granted) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background p-8">
        <View className="h-20 w-20 items-center justify-center rounded-full border border-border bg-surface">
          <Sparkle size={30} />
        </View>
        <Text className="text-center font-body-semibold text-2xl text-foreground" style={{ letterSpacing: -0.6 }}>
          Scan a token to check it
        </Text>
        <Text className="text-center font-body leading-5 text-muted">
          Alioth uses the camera only to read QR codes. Nothing is recorded or uploaded.
        </Text>
        <Button
          icon="camera-outline"
          label={permission.canAskAgain ? 'Allow camera' : 'Open settings to allow the camera'}
          // Once the camera was denied for good, Android won't ask again: only Settings can turn it back on.
          onPress={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
        />
      </View>
    )
  }

  return (
    <View className="flex-1 bg-night">
      <CameraView
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        facing="back"
        onBarcodeScanned={({ data }) => {
          if (handled.current) return
          if (!extractAddress(data)) {
            setMessage('No token or wallet address in that code. Try another one.')
            return
          }
          handled.current = true
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
          // The check screen works out whether it's a token or a wallet.
          router.replace({ pathname: '/check', params: { q: data } })
        }}
        style={{ flex: 1 }}
      />
      <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
        <View className="h-64 w-64">
          <View className={`${CORNER} left-0 top-0 rounded-tl-3xl border-l-2 border-t-2`} />
          <View className={`${CORNER} right-0 top-0 rounded-tr-3xl border-r-2 border-t-2`} />
          <View className={`${CORNER} bottom-0 left-0 rounded-bl-3xl border-b-2 border-l-2`} />
          <View className={`${CORNER} bottom-0 right-0 rounded-br-3xl border-b-2 border-r-2`} />
        </View>
      </View>
      <View
        className="absolute bottom-12 left-5 right-5 gap-1.5 rounded-3xl p-5"
        style={{ backgroundColor: 'rgba(10,10,35,0.82)', borderColor: 'rgba(255,255,255,0.12)', borderWidth: 1 }}
      >
        <Text className="text-center font-body-medium text-white">Point at a QR code with a token in it</Text>
        <Text className="text-center font-body text-sm" style={{ color: message ? '#F6C667' : PALETTE.ice }}>
          {message ?? 'Works with token and wallet addresses, Solana Pay links and explorer links.'}
        </Text>
      </View>
    </View>
  )
}
