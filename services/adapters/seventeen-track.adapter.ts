import type { ShipmentEvent, ShipmentStatus, ShipmentTimeline } from '~~/types/shipment-tracking'

const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : []
const text = (value: unknown): string => typeof value === 'string' ? value.trim() : ''
const date = (value: unknown): string | null => {
  const raw = text(value)
  // Never assign the server's local timezone to carrier timestamps without an offset.
  return /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) && Number.isFinite(Date.parse(raw)) ? new Date(raw).toISOString() : null
}
const statuses = new Set<ShipmentStatus>(['Unknown', 'NotFound', 'InfoReceived', 'InTransit', 'Expired', 'AvailableForPickup', 'OutForDelivery', 'DeliveryFailure', 'Delivered', 'Exception'])
export const emptyShipmentTimeline = (state: ShipmentTimeline['state']): ShipmentTimeline => ({ state, status: 'Unknown', carrierCode: null, updatedAt: null, events: [] })

/** An allowlisted public projection; recipient addresses, phone numbers and tags never leave the server. */
export function mapSeventeenTrack(value: unknown): ShipmentTimeline {
  const raw = record(value), info = record(raw.track_info)
  const status = text(record(info.latest_status).status) as ShipmentStatus
  const providers = list(record(info.tracking).providers).map(record)
  const events: ShipmentEvent[] = []
  const seen = new Set<string>()
  function append(value: unknown, carrier: string) {
    const event = record(value), rawTime = record(event.time_raw), translation = record(event.description_translation)
    const description = text(event.description)
    if (!description) return
    const occurredAt = date(event.time_utc) || date(event.time_iso)
    const originalTime = [text(rawTime.date), text(rawTime.time), text(rawTime.timezone)].filter(Boolean).join(' ')
    const location = text(event.location)
    const key = JSON.stringify([occurredAt || originalTime, description, location])
    if (seen.has(key)) return
    seen.add(key)
    events.push({ occurredAt, rawTime: originalTime, description, location, carrier,
      translation: text(translation.lang) && text(translation.description) ? { language: text(translation.lang), description: text(translation.description) } : null })
  }
  for (const provider of providers) for (const event of list(provider.events)) append(event, text(record(provider.provider).name))
  if (!events.length) append(info.latest_event, text(record(providers[0]?.provider).name))
  events.sort((a, b) => (b.occurredAt ? Date.parse(b.occurredAt) : -Infinity) - (a.occurredAt ? Date.parse(a.occurredAt) : -Infinity))
  const syncTimes = providers.map(provider => date(provider.latest_sync_time)).filter((time): time is string => !!time).sort()
  return { state: events.length ? 'ready' : 'pending', status: statuses.has(status) ? status : 'Unknown',
    carrierCode: Number.isSafeInteger(raw.carrier) && Number(raw.carrier) > 0 ? Number(raw.carrier) : null,
    updatedAt: syncTimes.at(-1) || null, events }
}

export interface TrackingReply {
  number: string
  carrierCode: number | null
  errorCode: number | null
  timeline: ShipmentTimeline | null
}
export function parseSeventeenTrackReply(value: unknown): TrackingReply[] {
  const raw = record(value), data = record(raw.data)
  if (raw.code !== 0 || list(data.errors).length || !Array.isArray(data.accepted) || !Array.isArray(data.rejected)) throw new Error('Tracking service unavailable')
  return [...data.accepted.map((value: unknown) => {
    const row = record(value), timeline = mapSeventeenTrack(row)
    return { number: text(row.number), carrierCode: timeline.carrierCode, errorCode: null, timeline }
  }), ...data.rejected.map((value: unknown) => {
    const row = record(value), code = record(row.error).code
    return { number: text(row.number), carrierCode: Number(row.carrier) > 0 ? Number(row.carrier) : null, errorCode: typeof code === 'number' ? code : -1, timeline: null }
  })]
}
