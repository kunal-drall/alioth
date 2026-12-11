'use no memo'
// Home-screen widget. Widgets are drawn by Android from this description, outside React Native, so the
// React Compiler must leave this file alone ('use no memo') and only widget primitives can be used.
import { FlexWidget, TextWidget } from 'react-native-android-widget'

export const MOVERS_WIDGET = 'Movers'

export interface WidgetRow {
  address: string
  symbol: string
  price: string
  change: string
  up: boolean
}

const C = { bg: '#0A0A23', fg: '#FFFFFF', muted: '#9497C2', up: '#5BE3A6', down: '#FF7D8A' } as const

export function MoversWidget({ rows, updated, message }: { rows: WidgetRow[]; updated: string; message?: string }) {
  return (
    <FlexWidget
      accessibilityLabel="Alioth: rising on Solana today"
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: C.bg,
        borderRadius: 24,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}>
        <TextWidget style={{ color: C.fg, fontSize: 14, fontWeight: '600' }} text="Rising on Solana today" />
        <TextWidget style={{ color: C.muted, fontSize: 12 }} text={updated} />
      </FlexWidget>
      {message ? (
        <TextWidget maxLines={2} style={{ color: C.muted, fontSize: 13 }} text={message} />
      ) : (
        rows.map((r) => (
          <FlexWidget
            accessibilityLabel={`${r.symbol} ${r.price}, ${r.change} today. Opens its check in Alioth.`}
            clickAction="OPEN_URI"
            clickActionData={{ uri: `alioth://token/${r.address}` }}
            key={r.address}
            style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <TextWidget maxLines={1} style={{ color: C.fg, fontSize: 16, fontWeight: '500' }} text={r.symbol} truncate="END" />
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TextWidget style={{ color: C.fg, fontSize: 15 }} text={r.price} />
              <TextWidget style={{ color: r.up ? C.up : C.down, fontSize: 15, fontWeight: '600', marginLeft: 10 }} text={r.change} />
            </FlexWidget>
          </FlexWidget>
        ))
      )}
      <TextWidget style={{ color: C.muted, fontSize: 10 }} text="Data provided by CoinGecko" />
    </FlexWidget>
  )
}
