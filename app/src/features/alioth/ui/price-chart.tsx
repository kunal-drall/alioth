import { useId, useState } from 'react'
import { Text, View, type LayoutChangeEvent } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg'

import { useTheme } from '@/features/shell/data-access/use-theme'

/** Minimal line chart for [unixSeconds, price] points. Colour follows the period's direction. */
export function PriceChart({ points, height = 160 }: { points: [number, number][]; height?: number }) {
  const [width, setWidth] = useState(0)
  const { upColor, downColor } = useTheme()
  const id = useId().replace(/:/g, '')
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)

  if (points.length < 2) {
    return (
      <View className="items-center justify-center" style={{ height }}>
        <Text className="font-body text-sm text-muted">Not enough trading history to chart.</Text>
      </View>
    )
  }

  const values = points.map((p) => p[1])
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || max || 1
  const up = values[values.length - 1]! >= values[0]!
  const color = up ? upColor : downColor
  const pad = 10

  const x = (i: number) => (i / (points.length - 1)) * (width - pad) // leave room for the end dot
  const y = (v: number) => pad + (1 - (v - min) / span) * (height - pad * 2)
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1)},${height} L0,${height} Z`
  const endX = x(points.length - 1)
  const endY = y(values[values.length - 1]!)

  return (
    <View onLayout={onLayout} style={{ height }}>
      {width > 0 ? (
        <Svg height={height} width={width}>
          <Defs>
            <LinearGradient id={`fill${id}`} x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.16} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill={`url(#fill${id})`} />
          <Path d={line} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} />
          <Circle cx={endX} cy={endY} fill={color} opacity={0.18} r={8} />
          <Circle cx={endX} cy={endY} fill={color} r={3.5} />
        </Svg>
      ) : null}
    </View>
  )
}
