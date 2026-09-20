import { registrationContext, type ShipmentQueryContext } from './context'
import { emptyShipmentTimeline, parseSeventeenTrackReply, type TrackingReply } from '~~/services/adapters/seventeen-track.adapter'
import type { ShipmentTimeline, ShipmentTracking } from '~~/types/shipment-tracking'

export type TrackingOperation = 'gettrackinfo' | 'register'
export interface TrackingRequestItem { number: string; carrier?: number; destination_postal_code?: string; destination_country?: string; phone_number_last_4?: string; lang?: string; translation_mode?: 'UseDefaultLang' }
export type TrackingRequest = (operation: TrackingOperation, items: TrackingRequestItem[]) => Promise<unknown>
interface Options { now?: () => number; carrierCodes?: Record<string, number> }
const MISSING = -18019902, DUPLICATE = -18019901, NO_DATA = -18019909
const NEEDS_INFO = new Set([-18019903, -18019910, -18010018, -18010019, -18010020, -18010022])
const CAPACITY = 1000

/** Only call with tracking records read from an already authorized Shopify order. */
export function createSeventeenTrackService(request: TrackingRequest, options: Options = {}) {
  const now = options.now || Date.now
  const carrierCodes = new Map(Object.entries(options.carrierCodes || {}).map(([name, code]) => [name.trim().toLowerCase(), code]))
  const cache = new Map<string, { until: number; timeline: ShipmentTimeline }>()
  const carriers = new Map<string, number>()
  const inflight = new Map<string, Promise<ShipmentTimeline>>()
  const keyOf = (item: ShipmentTracking) => JSON.stringify([item.number.trim(), item.company.trim().toLowerCase()])
  function save(key: string, timeline: ShipmentTimeline) {
    cache.delete(key)
    cache.set(key, { until: now() + (timeline.state === 'ready' ? 300_000 : 60_000), timeline })
    if (timeline.carrierCode) { carriers.delete(key); carriers.set(key, timeline.carrierCode) }
    while (cache.size > CAPACITY) cache.delete(cache.keys().next().value!)
    while (carriers.size > CAPACITY) carriers.delete(carriers.keys().next().value!)
  }
  function match(replies: TrackingReply[], item: TrackingRequestItem) {
    const matches = replies.filter(row => row.number === item.number && (!item.carrier || row.carrierCode === item.carrier || (!row.carrierCode && row.errorCode !== null)))
    return matches.length === 1 ? matches[0] : undefined
  }
  async function batch(items: { key: string; query: TrackingRequestItem; context?: ShipmentQueryContext; resolve: (value: ShipmentTimeline) => void }[]) {
    const results = new Map<string, ShipmentTimeline>()
    try {
      const replies = parseSeventeenTrackReply(await request('gettrackinfo', items.map(item => item.query)))
      const missing: typeof items = []
      for (const item of items) {
        const reply = match(replies, item.query)
        if (reply?.errorCode === MISSING) missing.push(item)
        else if (reply?.errorCode === null && reply.timeline) results.set(item.key, reply.timeline)
        else results.set(item.key, emptyShipmentTimeline(reply?.errorCode === NO_DATA ? 'pending' : NEEDS_INFO.has(reply?.errorCode || 0) ? 'needs_info' : 'unavailable'))
      }
      if (missing.length) {
        // No email/notifications, paid translations, or real-time refresh calls.
        const registered = parseSeventeenTrackReply(await request('register', missing.map(item => ({ ...item.query, ...registrationContext(item.context), lang: 'en', translation_mode: 'UseDefaultLang' }))))
        for (const item of missing) {
          const reply = match(registered, item.query)
          const ok = reply && (reply.errorCode === null || reply.errorCode === DUPLICATE)
          const timeline = emptyShipmentTimeline(ok ? 'pending' : NEEDS_INFO.has(reply?.errorCode || 0) ? 'needs_info' : 'unavailable')
          timeline.carrierCode = reply?.carrierCode || null
          results.set(item.key, timeline)
        }
      }
    } catch { /* Keep successful parcels when a later registration request fails. Never forward upstream errors. */ }
    finally {
      for (const item of items) {
        const timeline = results.get(item.key) || emptyShipmentTimeline('unavailable')
        save(item.key, timeline); inflight.delete(item.key); item.resolve(timeline)
      }
    }
  }
  async function lookup(items: ShipmentTracking[], context?: ShipmentQueryContext): Promise<ShipmentTracking[]> {
    const fresh: Parameters<typeof batch>[0] = []
    const pending = items.map(item => {
      const number = item.number.trim(), key = keyOf(item)
      if (!number) return Promise.resolve({ ...item })
      if (!/^[a-zA-Z0-9-]{5,50}$/.test(number)) return Promise.resolve({ ...item, timeline: emptyShipmentTimeline('unavailable') })
      const cached = cache.get(key)
      if (cached && cached.until > now()) return Promise.resolve({ ...item, timeline: cached.timeline })
      let work = inflight.get(key)
      if (!work) {
        // Bound concurrent new numbers as well as retained cache entries.
        if (inflight.size >= CAPACITY) return Promise.resolve({ ...item, timeline: emptyShipmentTimeline('unavailable') })
        let resolve!: (value: ShipmentTimeline) => void
        work = new Promise<ShipmentTimeline>(done => { resolve = done })
        inflight.set(key, work)
        const carrier = carriers.get(key) || carrierCodes.get(item.company.trim().toLowerCase())
        fresh.push({ key, context, query: { number, ...(carrier ? { carrier } : {}) }, resolve })
      }
      return work.then(timeline => ({ ...item, timeline }))
    })
    // Every API request respects the provider's 40-number bound. Batches are independent.
    await Promise.all(Array.from({ length: Math.ceil(fresh.length / 40) }, (_, i) => batch(fresh.slice(i * 40, (i + 1) * 40))))
    return Promise.all(pending)
  }
  return { lookup }
}
