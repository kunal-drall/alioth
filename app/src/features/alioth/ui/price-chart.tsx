import { useState } from 'react'
import { Text, View, type LayoutChangeEvent } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

/** Minimal line chart for [unixSeconds, price] points. Colour follows the period's direction. */
export function PriceChart({ points, height = 160 }: { points: [number, number][]; height?: number }) {
  const [width, setWidth] = useState(0)
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)

  if (points.length < 2) {
    return (
      <View className="items-center justify-center" style={{ height }}>
        <Text className="text-sm text-neutral-500">Not enough trading history to chart.</Text>
      </View>
    )
  }

  const values = points.map((p) => p[1])
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || max || 1
  const up = values[values.length - 1]! >= values[0]!
  const color = up ? '#10B981' : '#F43F5E'
  const pad = 4

  const x = (i: number) => (i / (points.length - 1)) * width
  const y = (v: number) => pad + (1 - (v - min) / span) * (height - pad * 2)
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`

  return (
    <View onLayout={onLayout} style={{ height }}>
      {width > 0 ? (
        <Svg height={height} width={width}>
          <Defs>
            <LinearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.25} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill="url(#fill)" />
          <Path d={line} fill="none" stroke={color} strokeLinejoin="round" strokeWidth={2} />
        </Svg>
      ) : null}
    </View>
  )
}
