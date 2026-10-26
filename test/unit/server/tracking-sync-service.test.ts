import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTrackingSyncService } from '../../../server/utils/tracking-sync/service'
import { createTrackingSyncStore } from '../../../server/utils/tracking-sync/store'
import { resolveTrackingSyncConfig } from '../../../server/utils/tracking-sync/config'
import { TrackingWriteRejected, type FulfillmentSnapshot, type TrackingEvent, type TrackingJob } from '../../../server/utils/tracking-sync/contracts'

const dirs: string[] = []
afterEach(async () => { for (const path of dirs.splice(0)) await rm(path, { recursive: true, force: true }) })
const id = 'gid://shopify/Fulfillment/123'
const timestamp = '2026-09-21T10:00:00.000Z'
const providerRow = (number = 'TRACK123', status = 'Delivered', carrier = 190094) => ({ number, carrier, track_info: { latest_status: { status }, latest_event: { stage: status, time_utc: timestamp } } })
const response = (accepted: unknown[], rejected: unknown[] = []) => ({ code: 0, data: { accepted, rejected } })
async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), 'tracking-service-')); dirs.push(dir)
  let time = Date.parse('2026-09-21T12:00:00Z')
  const store = createTrackingSyncStore(dir, 's'.repeat(32))
  const snapshot: FulfillmentSnapshot = { id, createdAt: '2026-09-21T09:00:00Z', status: 'SUCCESS', orderCancelled: false, displayStatus: 'IN_TRANSIT', tracking: [{ number: 'TRACK123', company: '4PX' }], context: {}, latestEvent: null }
  const events: TrackingEvent[] = []
  const gateway = {
    fulfillment: vi.fn(async () => structuredClone(snapshot)),
    hasEvent: vi.fn(async (_id: string, message: string) => events.some(event => event.message === message)),
    writeEvent: vi.fn(async (_id: string, event: TrackingEvent) => { events.push(event) }),
    discover: vi.fn(async () => ({ ids: [], cursor: null })),
  }
  const request = vi.fn(async () => response([providerRow()]))
  const config = resolveTrackingSyncConfig({ syncEnabled: true, syncSingleProcess: true, syncDirectory: dir, syncSecret: 's'.repeat(32), apiKey: 'key', syncFulfillmentIds: id, carrierCodes: { '4PX': 190094 } })
  const build = () => createTrackingSyncService({ store, gateway, request, config, now: () => time })
  const service = build()
  return { store, snapshot, events, gateway, request, service, build, config, advance: () => { time += 7 * 3600_000 } }
}

describe('durable Shopify shipment synchronization', () => {
  it('writes one event, recovers across restart, and suppresses duplicate signals', async () => {
    const f = await fixture()
    await f.service.tick()
    expect(f.events).toHaveLength(1)
    expect(f.events[0]).toMatchObject({ status: 'DELIVERED', happenedAt: timestamp })
    const restarted = f.build()
    await restarted.enqueueSignal({ number: 'TRACK123', carrier: 190094 })
    await restarted.tick()
    expect(f.events).toHaveLength(1)
  })
  it('registers only explicit missing numbers and later writes their provider result', async () => {
    const f = await fixture()
    f.request.mockResolvedValueOnce(response([], [{ number: 'TRACK123', carrier: 190094, error: { code: -18019902 } }]))
      .mockResolvedValueOnce(response([{ number: 'TRACK123', carrier: 190094 }]))
    await f.service.tick()
    expect(f.events).toHaveLength(0)
    expect(f.request).toHaveBeenNthCalledWith(2, 'register', [expect.objectContaining({ number: 'TRACK123', carrier: 190094 })])
    f.advance(); await f.service.tick()
    expect(f.events).toHaveLength(1)
  })
  it('does not register after provider errors or use a wrong-carrier reply', async () => {
    const f = await fixture()
    f.request.mockRejectedValueOnce(new Error('outage'))
    await f.service.tick()
    expect(f.request).toHaveBeenCalledTimes(1); expect(f.events).toHaveLength(0)
    f.request.mockResolvedValue(response([providerRow('TRACK123', 'Delivered', 999)]))
    f.advance(); await f.service.tick()
    expect(f.events).toHaveLength(0)
  })
  it('reports discovery and job failures with their stage while preserving retries', async () => {
    const f = await fixture(), onError = vi.fn()
    f.config.fulfillmentIds = []; f.config.since = '2026-09-21T00:00:00Z'
    const discoveryError = new Error('discovery outage'), jobError = new Error('provider outage')
    f.gateway.discover.mockRejectedValueOnce(discoveryError)
    f.request.mockRejectedValueOnce(jobError)
    const service = createTrackingSyncService({ ...f, now: () => Date.parse('2026-09-21T12:00:00Z'), onError })
    await service.enqueueFulfillment(id)
    await service.tick()
    expect(onError).toHaveBeenNthCalledWith(1, discoveryError, 'discovery')
    expect(onError).toHaveBeenNthCalledWith(2, jobError, 'job')
    expect((await f.store.list<TrackingJob>('job'))[0]).toMatchObject({ attempts: 1, problem: 'retry_pending', dueAt: Date.parse('2026-09-21T12:01:00Z') })
    expect(f.events).toHaveLength(0)
  })
  it('waits for every current parcel before marking delivery', async () => {
    const f = await fixture()
    f.snapshot.tracking.push({ number: 'TRACK456', company: '4PX' })
    f.request.mockResolvedValue(response([providerRow(), providerRow('TRACK456', 'InTransit')]))
    await f.service.tick()
    expect(f.events[0]?.status).toBe('IN_TRANSIT')
    f.request.mockResolvedValue(response([providerRow(), providerRow('TRACK456')]))
    f.advance(); await f.service.tick()
    // A delayed carrier response can advance aggregate progress at the same timestamp.
    expect(f.events.some(event => event.status === 'DELIVERED')).toBe(true)
  })
  it('rechecks cancellation and tracking replacement before mutating Shopify', async () => {
    const f = await fixture()
    f.gateway.fulfillment.mockResolvedValueOnce(structuredClone(f.snapshot)).mockImplementation(async () => ({ ...f.snapshot, tracking: [{ number: 'REPLACED123', company: '4PX' }] }))
    await f.service.tick(); expect(f.events).toHaveLength(0)
    f.snapshot.orderCancelled = true; f.advance(); await f.service.tick()
    expect(f.events).toHaveLength(0)
  })
  it('reconciles accepted-but-timed-out writes without duplicating them', async () => {
    const f = await fixture()
    f.gateway.writeEvent.mockImplementationOnce(async (_id, event) => { f.events.push(event); throw new Error('timeout') })
    await f.service.tick()
    expect((await f.store.list<TrackingJob>('job'))[0]?.intent?.uncertain).toBe(true)
    f.advance(); await f.build().tick()
    expect(f.gateway.writeEvent).toHaveBeenCalledTimes(1)
    expect((await f.store.list<TrackingJob>('job'))[0]?.intent).toBeUndefined()
  })
  it('holds unconfirmed timeout outcomes for review and retries explicit rejections', async () => {
    const f = await fixture()
    f.gateway.writeEvent.mockRejectedValueOnce(new Error('unknown outcome'))
    await f.service.tick(); f.advance(); await f.build().tick()
    expect(f.gateway.writeEvent).toHaveBeenCalledTimes(1)
    expect((await f.store.list<TrackingJob>('job'))[0]?.problem).toBe('uncertain_write')
    const other = await fixture()
    other.gateway.writeEvent.mockRejectedValueOnce(new TrackingWriteRejected('rejected'))
    await other.service.tick(); other.advance(); await other.service.tick()
    expect(other.events).toHaveLength(1)
  })
  it('does not regress delivered Shopify records or write events before fulfillment creation', async () => {
    const f = await fixture(); f.snapshot.displayStatus = 'DELIVERED'
    f.request.mockResolvedValue(response([providerRow('TRACK123', 'InTransit')]))
    await f.service.tick(); expect(f.events).toHaveLength(0)
    const other = await fixture(); other.snapshot.createdAt = '2026-09-21T11:00:00Z'
    await other.service.tick(); expect(other.events).toHaveLength(0)
  })
  it('does not let overdue terminal jobs starve an active shipment', async () => {
    const f = await fixture(); f.config.fulfillmentIds = []; f.config.since = '2026-09-21T00:00:00Z'
    for (let n = 1; n <= 20; n++) await f.store.put({ kind: 'job', id: 'terminal-' + n, fulfillmentId: 'gid://shopify/Fulfillment/' + n, createdAt: 1, updatedAt: Date.parse(timestamp), dueAt: 0, attempts: 0, bindings: [], terminal: true })
    await f.service.enqueueFulfillment(id); await f.service.tick()
    expect(f.events).toHaveLength(1)
  })
  it('processes matched callbacks even when a hundred unmatched signals arrived first', async () => {
    const f = await fixture(); f.request.mockResolvedValueOnce(response([providerRow('TRACK123', 'InTransit')]))
    await f.service.tick()
    for (let n = 0; n < 100; n++) await f.service.enqueueSignal({ number: 'UNKNOWN' + n, carrier: 190094 })
    await f.service.enqueueSignal({ number: 'TRACK123', carrier: 190094 }); await f.service.tick()
    expect(f.events.at(-1)?.status).toBe('DELIVERED')
  })
})
