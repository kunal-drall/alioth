// Price alerts live on the phone only (MMKV): no account, and the server never learns what you watch.
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

export interface PriceAlert {
  id: string
  mint: string
  symbol: string
  image: string | null
  direction: 'above' | 'below'
  targetUsd: number
  createdAt: number
  firedAt: number | null
  firedPriceUsd: number | null
}

export const MAX_ALERTS = 20
const storage = createMMKV({ id: 'alerts' })
const KEY = 'price-alerts:v1'

/** Read from storage every time: the background task may run in a separate JS runtime from the screens. */
export function loadAlerts(): PriceAlert[] {
  try {
    const list = JSON.parse(storage.getString(KEY) ?? '[]') as unknown
    return Array.isArray(list) ? (list as PriceAlert[]) : []
  } catch {
    return []
  }
}

export const $alerts = atom<PriceAlert[]>(loadAlerts())

function save(list: PriceAlert[]) {
  storage.set(KEY, JSON.stringify(list))
  $alerts.set(list)
}

export function addAlert(input: Pick<PriceAlert, 'mint' | 'symbol' | 'image' | 'direction' | 'targetUsd'>) {
  const list = loadAlerts()
  if (list.filter((a) => !a.firedAt).length >= MAX_ALERTS) throw new Error(`You can have up to ${MAX_ALERTS} alerts. Delete one first.`)
  const alert: PriceAlert = {
    ...input,
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    firedAt: null,
    firedPriceUsd: null,
  }
  save([alert, ...list])
  return alert
}

export function removeAlert(id: string) {
  save(loadAlerts().filter((a) => a.id !== id))
}

export function markFired(fired: { id: string; priceUsd: number }[]) {
  const byId = new Map(fired.map((f) => [f.id, f.priceUsd]))
  save(loadAlerts().map((a) => (byId.has(a.id) ? { ...a, firedAt: Date.now(), firedPriceUsd: byId.get(a.id)! } : a)))
}

/** Refresh the screens' copy after a background run. */
export function reloadAlerts() {
  $alerts.set(loadAlerts())
}
