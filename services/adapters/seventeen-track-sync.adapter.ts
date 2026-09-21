import type { Observation, TrackingSignal, TrackingStatus } from '~~/server/utils/tracking-sync/contracts'

const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const mappings: Record<string, TrackingStatus> = { InfoReceived: 'CONFIRMED', InTransit: 'IN_TRANSIT', OutForDelivery: 'OUT_FOR_DELIVERY', AvailableForPickup: 'READY_FOR_PICKUP', DeliveryFailure: 'ATTEMPTED_DELIVERY', Delivered: 'DELIVERED' }
const isoDate = (value: unknown): string | null => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null

export function parseTrackingSignal(value: unknown): TrackingSignal {
  const raw = object(value), data = object(raw.data)
  if (!['TRACKING_UPDATED', 'TRACKING_STOPPED'].includes(String(raw.event)) || typeof data.number !== 'string' || !/^[a-zA-Z0-9-]{5,50}$/.test(data.number) || !Number.isSafeInteger(data.carrier) || Number(data.carrier) <= 0) throw new Error('Invalid tracking notification')
  return { number: data.number, carrier: Number(data.carrier) }
}

/** A timestamp must belong to this status, never to the time the webhook arrived. */
export function trackingObservation(value: unknown): Observation | null {
  const raw = object(value), info = object(raw.track_info), latest = object(info.latest_event)
  const stage = String(object(info.latest_status).status), status = mappings[stage]
  if (!status || typeof raw.number !== 'string' || !/^[a-zA-Z0-9-]{5,50}$/.test(raw.number) || !Number.isSafeInteger(raw.carrier) || Number(raw.carrier) <= 0) return null
  const compatible = (value: unknown) => value === stage || (stage === 'InTransit' && ['PickedUp', 'Departure', 'Arrival'].includes(String(value)))
  const eventStage = latest.stage ?? (typeof latest.sub_status === 'string' ? latest.sub_status.split('_')[0] : null)
  let happenedAt = compatible(eventStage) ? isoDate(latest.time_utc) || isoDate(latest.time_iso) : null
  if (!happenedAt && Array.isArray(info.milestone)) {
    happenedAt = info.milestone.map(object).filter(item => compatible(item.key_stage)).map(item => isoDate(item.time_utc) || isoDate(item.time_iso)).filter((time): time is string => !!time).sort().at(-1) || null
  }
  return happenedAt ? { number: raw.number, carrier: Number(raw.carrier), status, happenedAt } : null
}

export function aggregateTracking(rows: (Observation | null)[]): Pick<Observation, 'status' | 'happenedAt'> | null {
  if (!rows.length || rows.some(row => !row)) return null
  const all = rows as Observation[], pending = all.filter(row => row.status !== 'DELIVERED')
  let status: TrackingStatus = 'DELIVERED'
  if (pending.length) {
    if (pending.some(row => row.status === 'CONFIRMED')) status = 'CONFIRMED'
    else if (pending.every(row => row.status === pending[0]!.status)) status = pending[0]!.status
    else status = 'IN_TRANSIT'
  }
  const applicable = all.filter(row => row.status === status)
  const times = (applicable.length ? applicable : pending).map(row => row.happenedAt).sort()
  return { status, happenedAt: times.at(-1)! }
}

export function trackingSyncReplies(value: unknown) {
  const raw = object(value), data = object(raw.data)
  if (raw.code !== 0 || !Array.isArray(data.accepted) || !Array.isArray(data.rejected) || (Array.isArray(data.errors) && data.errors.length)) throw new Error('Tracking query failed')
  return {
    accepted: data.accepted.map(value => { const item = object(value); return { number: String(item.number || ''), carrier: Number(item.carrier) || 0, observation: trackingObservation(item) } }),
    rejected: data.rejected.map(value => { const item = object(value); return { number: String(item.number || ''), carrier: Number(item.carrier) || 0, code: Number(object(item.error).code) } }),
  }
}
