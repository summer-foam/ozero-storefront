import type { ShipmentQueryContext } from './context'
import { createSeventeenTrackClient } from './client'
import { createSeventeenTrackService } from './service'
import { emptyShipmentTimeline } from '~~/services/adapters/seventeen-track.adapter'
import type { ShipmentTracking } from '~~/types/shipment-tracking'

interface TrackingConfig { apiKey?: string; carrierCodes?: string | Record<string, number> }
interface Parcel { status: string; tracking: ShipmentTracking[] }
let signature = ''
let service: ReturnType<typeof createSeventeenTrackService> | undefined
function runtime(config: TrackingConfig) {
  const next = JSON.stringify([config.apiKey, config.carrierCodes])
  if (!service || next !== signature) {
    // Nitro parses JSON environment values before exposing runtimeConfig.
    const codes: unknown = typeof config.carrierCodes === 'string' ? JSON.parse(config.carrierCodes || '{}') : config.carrierCodes ?? {}
    if (!codes || typeof codes !== 'object' || Array.isArray(codes) || Object.values(codes).some(code => !Number.isSafeInteger(code) || Number(code) <= 0)) throw new Error('Invalid carrier configuration')
    service = createSeventeenTrackService(createSeventeenTrackClient(String(config.apiKey)), { carrierCodes: codes as Record<string, number> })
    signature = next
  }
  return service
}

/** Called only after existing order ownership/CAPTCHA/session checks have succeeded. */
export async function enrichOrderShipments(parcels: Parcel[], config?: TrackingConfig, provider?: Pick<ReturnType<typeof createSeventeenTrackService>, 'lookup'>, context?: ShipmentQueryContext): Promise<void> {
  if (!config?.apiKey?.trim()) return
  const active = parcels.filter(parcel => parcel.status.toLowerCase() !== 'cancelled')
  const rows = active.flatMap(parcel => parcel.tracking).filter(item => item.number.trim())
  if (!rows.length) return
  try {
    const result = await (provider || runtime(config)).lookup(rows, context)
    rows.forEach((row, index) => { row.timeline = result[index]?.timeline || emptyShipmentTimeline('unavailable') })
  } catch {
    for (const row of rows) row.timeline = emptyShipmentTimeline('unavailable')
  }
}
