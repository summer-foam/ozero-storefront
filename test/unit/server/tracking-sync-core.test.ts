import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { parseTrackingSignal, trackingObservation, aggregateTracking } from '../../../services/adapters/seventeen-track-sync.adapter'
import { resolveTrackingSyncConfig } from '../../../server/utils/tracking-sync/config'
import { createTrackingSyncStore } from '../../../server/utils/tracking-sync/store'

const directories: string[] = []
afterEach(async () => { for (const path of directories.splice(0)) await rm(path, { recursive: true, force: true }) })
const row = (status: string, number = 'TRACK123', time = '2026-09-21T10:00:00Z') => ({ number, carrier: 190094, track_info: { latest_status: { status }, latest_event: { stage: status, time_utc: time } } })

describe('tracking synchronization boundaries', () => {
  it('projects only valid number/carrier signals and never treats stopped as delivered', () => {
    expect(parseTrackingSignal({ event: 'TRACKING_STOPPED', data: { number: 'TRACK123', carrier: 190094, tag: 'untrusted', phone_number: 'private' } })).toEqual({ number: 'TRACK123', carrier: 190094 })
    expect(() => parseTrackingSignal({ event: 'TRACKING_UPDATED', data: { number: 'TRACK123', carrier: 0 } })).toThrow()
    expect(() => parseTrackingSignal({ event: 'other', data: {} })).toThrow()
  })
  it('requires a real timezone-qualified timestamp belonging to the mapped status', () => {
    expect(trackingObservation(row('Delivered'))).toEqual({ number: 'TRACK123', carrier: 190094, status: 'DELIVERED', happenedAt: '2026-09-21T10:00:00.000Z' })
    expect(trackingObservation(row('Delivered', 'TRACK123', '2026-09-21 10:00'))).toBeNull()
    expect(trackingObservation(row('NotFound'))).toBeNull()
    const mismatched = row('Delivered'); mismatched.track_info.latest_event.stage = 'InTransit'
    expect(trackingObservation(mismatched)).toBeNull()
  })
  it('uses an event sub-status only when its stage is absent and matches the current status', () => {
    const value = { number: '123456', carrier: 100786, track_info: {
      latest_status: { status: 'InTransit', sub_status: 'InTransit_Other' },
      latest_event: { stage: null as string | null, sub_status: 'InTransit_Other', time_utc: '2026-09-21T05:25:30Z' },
    } }
    expect(trackingObservation(value)).toEqual({ number: '123456', carrier: 100786, status: 'IN_TRANSIT', happenedAt: '2026-09-21T05:25:30.000Z' })
    value.track_info.latest_event.sub_status = 'Delivered_Other'
    expect(trackingObservation(value)).toBeNull()
    value.track_info.latest_event.sub_status = 'InTransit_Other'
    value.track_info.latest_event.stage = 'Delivered'
    expect(trackingObservation(value)).toBeNull()
    value.track_info.latest_event.stage = null
    value.track_info.latest_event.time_utc = ''
    expect(trackingObservation(value)).toBeNull()
  })
  it('validates an optional canonical webhook domain without changing the API hostname', () => {
    expect(resolveTrackingSyncConfig({ syncWebhookShopDomain: 'original.myshopify.com' }).webhookShopDomain).toBe('original.myshopify.com')
    expect(resolveTrackingSyncConfig({}).webhookShopDomain).toBe('')
    expect(() => resolveTrackingSyncConfig({ syncWebhookShopDomain: 'https://example.com/path' })).toThrow()
    expect(() => resolveTrackingSyncConfig({ syncWebhookShopDomain: 'evil.myshopify.com.attacker.test' })).toThrow()
  })
  it('requires every parcel for delivery and conservatively aggregates partial progress', () => {
    const delivered = trackingObservation(row('Delivered'))!
    const moving = trackingObservation(row('InTransit', 'TRACK456'))!
    expect(aggregateTracking([delivered, null])).toBeNull()
    expect(aggregateTracking([delivered, moving])).toEqual({ status: 'IN_TRANSIT', happenedAt: '2026-09-21T10:00:00.000Z' })
    expect(aggregateTracking([delivered, { ...delivered, number: 'TRACK456' }])?.status).toBe('DELIVERED')
    expect(aggregateTracking([])).toBeNull()
  })
  it('fails closed on missing rollout or persistence configuration', () => {
    expect(resolveTrackingSyncConfig({}).enabled).toBe(false)
    expect(() => resolveTrackingSyncConfig({ syncEnabled: true })).toThrow()
    const config = { syncEnabled: true, syncSingleProcess: true, syncDirectory: '.data/tracking', syncSecret: 's'.repeat(32), apiKey: 'key', syncFulfillmentIds: 'gid://shopify/Fulfillment/123' }
    expect(resolveTrackingSyncConfig(config).fulfillmentIds).toEqual(['gid://shopify/Fulfillment/123'])
    expect(() => resolveTrackingSyncConfig({ ...config, syncFulfillmentIds: '' })).toThrow()
    expect(() => resolveTrackingSyncConfig({ ...config, syncFulfillmentIds: 'wrong' })).toThrow()
  })
  it('persists encrypted records across restart and serializes concurrent updates', async () => {
    const path = await mkdtemp(join(tmpdir(), 'tracking-sync-')); directories.push(path)
    const store = createTrackingSyncStore(path, 's'.repeat(32))
    await store.put({ kind: 'signal', id: 'secret-number', number: 'TRACK123', carrier: 190094, createdAt: 1, dueAt: 0 })
    await Promise.all(Array.from({ length: 12 }, () => store.update('secret-number', record => ({ ...record!, dueAt: (record as { dueAt: number }).dueAt + 1 }))))
    const restored = createTrackingSyncStore(path, 's'.repeat(32))
    expect((await restored.get('secret-number'))?.dueAt).toBe(12)
    const files = await readdir(path)
    expect(files).toHaveLength(1)
    expect(await readFile(join(path, files[0]!), 'utf8')).not.toContain('TRACK123')
    await expect(createTrackingSyncStore(path, 'x'.repeat(32)).get('secret-number')).rejects.toThrow()
  })
  it.each(['PickedUp', 'Departure', 'Arrival'])('accepts the official %s transit milestone', stage => {
    const value = row('InTransit'); value.track_info.latest_event.stage = stage
    expect(trackingObservation(value)?.status).toBe('IN_TRANSIT')
  })
})
