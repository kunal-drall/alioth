// Small in-memory TTL cache that also de-duplicates concurrent requests for the same key.
// Keeps CoinGecko usage well inside the plan's rate limit when many app users view the same token.

interface Entry<T> {
  expiresAt: number
  value: Promise<T>
}

const MAX_ENTRIES = 5_000
const store = new Map<string, Entry<unknown>>()

export function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now()
  const hit = store.get(key) as Entry<T> | undefined
  if (hit && hit.expiresAt > now) return hit.value

  const value = load()
  store.set(key, { expiresAt: now + ttlMs, value })
  // Failed loads must not stay cached.
  value.catch(() => {
    if (store.get(key)?.value === value) store.delete(key)
  })

  if (store.size > MAX_ENTRIES) {
    // Drop the oldest insertions first (Map keeps insertion order).
    const excess = store.size - MAX_ENTRIES
    let i = 0
    for (const k of store.keys()) {
      if (i++ >= excess) break
      store.delete(k)
    }
  }
  return value
}

export function clearCache(): void {
  store.clear()
}

/** Drop one entry, so the next read loads fresh data. */
export function forget(key: string): void {
  store.delete(key)
}
