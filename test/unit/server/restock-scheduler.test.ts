import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRestockScheduler } from '../../../server/utils/restock/scheduler'
import { createRestockInbox } from '../../../server/utils/restock/inbox'
import type { EventRecord, RestockRecord, RestockService, RestockStore } from '../../../server/utils/restock/contracts'

function fixture() {
  const rows = new Map<string, RestockRecord>()
  const store: RestockStore = {
    get: async id => structuredClone(rows.get(id) ?? null) as never,
    put: async row => { rows.set(row.id, structuredClone(row)) },
    list: vi.fn(async filter => [...rows.values()].filter(row => Object.entries(filter).every(([key, value]) => (row as unknown as Record<string, unknown>)[key] === value))) as RestockStore['list'],
  }
  const service = { reconcile: vi.fn(async () => {}), retry: vi.fn(async () => {}), receipt: vi.fn(async () => {}), list: vi.fn(async () => []), cancel: vi.fn(async () => {}) } as unknown as RestockService
  const scheduler = createRestockScheduler({ store, service, reconcileMs: 7_200_000, coalesceMs: 30_000 })
  const event = (id: string): EventRecord => ({ kind: 'event', id, status: 'pending', topic: 'inventory_levels/update', inventoryItemId: 'gid://shopify/InventoryItem/1', createdAt: Date.now(), dueAt: Date.now() + 30_000 })
  return { rows, store, service, scheduler, event }
}
describe('restock event and recovery scheduling', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-09-14T00:00:00Z')) })
  afterEach(() => vi.useRealTimers())
  it('coalesces same-item events, persists completion, and performs no minute polling', async () => {
    const f = fixture()
    await f.scheduler.start()
    vi.mocked(f.service.reconcile).mockClear(); vi.mocked(f.store.list).mockClear()
    const first = f.event('event-1'); await f.store.put(first); f.scheduler.observe(first)
    await vi.advanceTimersByTimeAsync(10_000)
    const second = f.event('event-2'); await f.store.put(second); f.scheduler.observe(second)
    await vi.advanceTimersByTimeAsync(19_999)
    expect(f.service.reconcile).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(f.service.reconcile).toHaveBeenCalledExactlyOnceWith({ inventoryItemId: first.inventoryItemId })
    expect(f.rows.get('event-1')?.status).toBe('done')
    expect(f.rows.get('event-2')?.status).toBe('done')
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    expect(f.store.list).not.toHaveBeenCalled()
    expect(f.service.reconcile).toHaveBeenCalledTimes(1)
    f.scheduler.stop()
  })
  it('runs the fallback only at two hours and restores durable pending events on restart', async () => {
    const f = fixture(); const pending = f.event('persisted')
    f.rows.set(pending.id, pending)
    await f.scheduler.start()
    expect(f.service.reconcile).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(f.service.reconcile).toHaveBeenCalledWith({ inventoryItemId: pending.inventoryItemId })
    vi.mocked(f.service.reconcile).mockClear()
    await vi.advanceTimersByTimeAsync(7_169_999)
    expect(f.service.reconcile).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(f.service.reconcile).toHaveBeenCalledExactlyOnceWith()
    f.scheduler.stop()
  })
  it('keeps failed event work durable and retries without acknowledging completion', async () => {
    const f = fixture(); await f.scheduler.start()
    vi.mocked(f.service.reconcile).mockRejectedValueOnce(new Error('temporary upstream error'))
    const pending = f.event('failed'); await f.store.put(pending); f.scheduler.observe(pending)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(f.rows.get('failed')?.status).toBe('pending')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(f.rows.get('failed')?.status).toBe('done')
    f.scheduler.stop()
  })
  it('does not acknowledge or wake events until their durable write succeeds', async () => {
    const f = fixture(), wake = vi.fn()
    const put = vi.spyOn(f.store, 'put').mockRejectedValueOnce(new Error('Shopify unavailable'))
    const enqueue = createRestockInbox(f.store, wake), event = f.event('durable')
    await expect(enqueue(event)).rejects.toThrow('Shopify unavailable')
    expect(wake).not.toHaveBeenCalled()
    await Promise.all([enqueue(event), enqueue(event)])
    expect(put).toHaveBeenCalledTimes(2)
    expect(f.rows.get(event.id)).toEqual(event)
  })
  it('does not repeatedly schedule existing prepared messages while sending is paused', async () => {
    const f = fixture()
    const scheduler = createRestockScheduler({ store: f.store, service: f.service, reconcileMs: 7_200_000, coalesceMs: 30_000, sendingEnabled: false })
    await scheduler.start()
    scheduler.observe({ kind: 'delivery', id: 'prepared', status: 'prepared', nextAttemptAt: Date.now() } as RestockRecord)
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    expect(f.service.retry).not.toHaveBeenCalled()
    scheduler.stop()
  })
  it('waits for recovery backoff after a startup outage instead of spinning immediately', async () => {
    const f = fixture()
    vi.mocked(f.store.list).mockRejectedValueOnce(new Error('startup outage'))
    const timers = vi.spyOn(globalThis, 'setTimeout')
    await f.scheduler.start()
    expect(timers.mock.calls.at(-1)?.[1]).toBe(60_000)
    expect(f.service.reconcile).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(59_999)
    expect(f.service.reconcile).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(f.service.reconcile).toHaveBeenCalledTimes(1)
    f.scheduler.stop(); timers.mockRestore()
  })
})
