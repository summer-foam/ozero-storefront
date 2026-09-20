import { $fetch } from 'ofetch'
import type { TrackingRequest, TrackingOperation } from './service'

/** Per-process rate gate: the official limit is 3 requests/sec per endpoint. */
export function createSeventeenTrackClient(apiKey: string, fetcher: typeof $fetch = $fetch): TrackingRequest {
  const next = new Map<TrackingOperation, number>()
  let blockedUntil = 0
  return async (operation, items) => {
    try {
      if (!apiKey.trim() || !['register', 'gettrackinfo'].includes(operation) || !items.length || items.length > 40) throw new Error()
      const now = Date.now(), slot = Math.max(now, next.get(operation) || 0)
      if (blockedUntil > now || slot - now > 1050) throw new Error()
      next.set(operation, slot + 350)
      if (slot > now) await new Promise(resolve => setTimeout(resolve, slot - now))
      if (blockedUntil > Date.now()) throw new Error()
      return await fetcher<unknown>('https://api.17track.net/track/v2.4/' + operation, {
        method: 'POST', headers: { '17token': apiKey, 'content-type': 'application/json' },
        body: items, retry: 0, timeout: 4000, redirect: 'error',
      })
    } catch (error) {
      const status = (error as { status?: number; statusCode?: number }).statusCode ?? (error as { status?: number }).status
      if (status === 429 || status === 401) blockedUntil = Date.now() + 60_000
    }
    // Drop the original fetch error: it can contain authentication headers.
    throw new Error('Tracking service unavailable')
  }
}
