import { api } from '@/features/alioth/api'
import { price } from '@/features/alioth/format'

import { loadAlerts, markFired } from './alerts-store'
import { ALERT_CHANNEL, notify } from './notifications'

/** Compare every waiting alert with CoinGecko's live price and notify for each one crossed. Returns how many fired. */
export async function checkAlerts(): Promise<number> {
  const waiting = loadAlerts().filter((a) => !a.firedAt)
  if (waiting.length === 0) return 0
  const mints = [...new Set(waiting.map((a) => a.mint))].slice(0, 100)
  const { prices } = await api<{ prices: Record<string, { usd: number | null }> }>(`/v1/prices?addresses=${mints.join(',')}`)
  const fired: { id: string; priceUsd: number }[] = []
  for (const a of waiting) {
    const now = prices[a.mint]?.usd
    if (now == null) continue
    if (a.direction === 'above' ? now < a.targetUsd : now > a.targetUsd) continue
    fired.push({ id: a.id, priceUsd: now })
    await notify({
      channelId: ALERT_CHANNEL,
      title: `${a.symbol} is ${a.direction === 'above' ? 'up to' : 'down to'} ${price(now)}`,
      body: `You asked to hear when it went ${a.direction} ${price(a.targetUsd)}. Tap to see why it moved and check it before you trade.`,
      url: `/token/${a.mint}`,
    })
  }
  if (fired.length) markFired(fired)
  return fired.length
}
