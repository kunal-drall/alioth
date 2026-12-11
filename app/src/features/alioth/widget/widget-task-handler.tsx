'use no memo'
import type { WidgetTaskHandlerProps } from 'react-native-android-widget'

import { api, type Movers } from '@/features/alioth/api'
import { pct, price } from '@/features/alioth/format'

import { MoversWidget } from './movers-widget'

const clock = () => new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

/** Builds the widget from today's top risers on Solana (CoinGecko, through the Alioth server). */
export async function renderMoversWidget() {
  try {
    const movers = await api<Movers>('/v1/discover/movers?window=24h')
    const rows = movers.gainers.slice(0, 3).map((t) => ({
      address: t.address,
      symbol: t.symbol,
      price: price(t.priceUsd),
      change: pct(t.change24hPct, { sign: true, digits: 1 }),
      up: (t.change24hPct ?? 0) >= 0,
    }))
    return <MoversWidget message={rows.length ? undefined : 'Nothing is rising much today.'} rows={rows} updated={clock()} />
  } catch {
    return <MoversWidget message="Can’t reach Alioth right now. Tap to open the app." rows={[]} updated={clock()} />
  }
}

export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  // Clicks are handled by OPEN_APP / OPEN_URI natively; nothing to redraw when a widget is removed.
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return
  renderWidget(await renderMoversWidget())
}
