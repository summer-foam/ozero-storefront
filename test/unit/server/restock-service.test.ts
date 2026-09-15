import { describe, expect, it, vi } from 'vitest'
import { createRestockService } from '../../../server/utils/restock/service'
import type { DeliveryRecord, EventRecord, RestockFilter, RestockMessage, RestockRecord, RestockStore, RestockVariant } from '../../../server/utils/restock/contracts'

const input = { variantId: 'gid://shopify/ProductVariant/1', country: 'US', locale: 'en' as const }
const customer = 'gid://shopify/Customer/1'
const other = 'gid://shopify/Customer/2'
const day = 86_400_000
const soldOut: RestockVariant = { ...input, productId: 'gid://shopify/Product/1', inventoryItemId: 'gid://shopify/InventoryItem/1', title: 'Gloves', variantTitle: 'Black / M', image: '', productUrl: '/product/gloves', available: false, inStock: false, tracked: true }

class MemoryStore implements RestockStore {
  records = new Map<string, RestockRecord>()
  failPut: ((record: RestockRecord) => boolean) | undefined
  async get<T extends RestockRecord>(id: string): Promise<T | null> { return structuredClone(this.records.get(id) as T ?? null) }
  async put(record: RestockRecord) {
    if (this.failPut?.(record)) throw new Error('private storage credentials must not escape')
    this.records.set(record.id, structuredClone(record))
  }
  async list<T extends RestockRecord>(filter: RestockFilter): Promise<T[]> {
    return structuredClone([...this.records.values()].filter(record => Object.entries(filter).every(([key, value]) => value === undefined || (record as unknown as Record<string, unknown>)[key] === value)) as T[])
  }
}
function fixture() {
  const store = new MemoryStore()
  let time = 1_800_000_000_000
  let serial = 0
  const gateway = { variant: vi.fn(async () => structuredClone(soldOut) as RestockVariant | null), customerEmail: vi.fn(async () => 'member@example.com' as string | null) }
  const mail = { from: 'OZERO <restock@example.com>', send: vi.fn(async (_message: RestockMessage, _deliveryId: string) => ({ id: 'provider-1' })) }
  const create = (sendingEnabled = true, activeStore: RestockStore = store) => createRestockService({ store: activeStore, gateway, mail, sendingEnabled, siteUrl: 'https://ozero.example', now: () => time, newId: () => `generation-${++serial}` })
  const service = create()
  return { store, gateway, mail, service, create, advance: (ms: number) => { time += ms }, stock: () => gateway.variant.mockResolvedValue({ ...soldOut, available: true, inStock: true }), deliveries: () => store.list<DeliveryRecord>({ kind: 'delivery' }) }
}
function receipt(delivery: DeliveryRecord, receiptType: string, receiptAt: number): EventRecord {
  return { kind: 'event', id: `event-${receiptType}-${receiptAt}`, status: 'pending', topic: 'resend', deliveryId: delivery.id, providerId: 'provider-1', receiptType, receiptAt, createdAt: receiptAt, dueAt: receiptAt }
}

describe('restock service', () => {
  it('deduplicates concurrent subscriptions across service instances and hides private fields', async () => {
    const f = fixture()
    const results = await Promise.all([f.service.subscribe(customer, input), f.create().subscribe(customer, input)])
    expect(results[0]).toEqual(results[1])
    expect(results[0]).not.toHaveProperty('customerId')
    expect(results[0]).not.toHaveProperty('generation')
    expect(await f.store.list({ kind: 'subscription' })).toHaveLength(1)
    expect(f.mail.send).not.toHaveBeenCalled()
    expect(Object.keys(f.gateway)).toEqual(['variant', 'customerEmail'])
  })

  it('filters owners even with an overbroad store and prevents foreign cancellation', async () => {
    const f = fixture()
    const first = await f.service.subscribe(customer, input)
    await f.service.subscribe(other, input)
    const unsafeStore = { get: f.store.get.bind(f.store), put: f.store.put.bind(f.store), list: <T extends RestockRecord>(filter: RestockFilter) => f.store.list<T>({ kind: filter.kind }) }
    expect(await f.create(true, unsafeStore).list(customer)).toEqual([first])
    await expect(f.service.cancel(other, first.id)).rejects.toMatchObject({ statusCode: 404 })
    expect((await f.service.list(customer))[0]?.status).toBe('waiting')
  })

  it.each([null, { ...soldOut, available: true }, { ...soldOut, inStock: true }, { ...soldOut, tracked: false }])('rejects unavailable, purchasable, untracked or non-sold-out variants', async variant => {
    const f = fixture()
    f.gateway.variant.mockResolvedValue(variant)
    await expect(f.service.subscribe(customer, input)).rejects.toMatchObject({ statusCode: 409 })
    expect(await f.store.list({ kind: 'subscription' })).toHaveLength(0)
  })

  it('rejects missing customer identity and malformed variant input', async () => {
    const f = fixture()
    await expect(f.service.subscribe('', input)).rejects.toMatchObject({ statusCode: 401 })
    await expect(f.service.subscribe(customer, { ...input, variantId: 'fake' })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('cancels before submission and expires after 90 days without sending', async () => {
    const f = fixture()
    const sub = await f.service.subscribe(customer, input)
    await f.service.cancel(customer, sub.id)
    await f.service.subscribe(other, input)
    f.advance(90 * day)
    f.stock()
    await f.service.reconcile()
    expect((await f.service.list(customer))[0]?.status).toBe('cancelled')
    expect((await f.service.list(other))[0]?.status).toBe('expired')
    expect(f.mail.send).not.toHaveBeenCalled()
  })

  it('does not consume waiting subscriptions with sending disabled', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    await f.create(false).reconcile()
    expect((await f.service.list(customer))[0]?.status).toBe('waiting')
    expect(await f.deliveries()).toHaveLength(0)
    expect(f.mail.send).not.toHaveBeenCalled()
  })

  it('coalesces catalog queries per variant/country/locale and sends once per generation', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    await f.service.subscribe(other, input)
    f.stock()
    f.gateway.variant.mockClear()
    await f.service.reconcile()
    expect(f.gateway.variant).toHaveBeenCalledTimes(1)
    expect(f.mail.send).toHaveBeenCalledTimes(2)
    await f.service.reconcile()
    expect(f.mail.send).toHaveBeenCalledTimes(2)
    expect((await f.service.list(customer))[0]?.status).toBe('notified')
  })

  it('only queries waiting and queued subscriptions during reconciliation', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    const reads = vi.spyOn(f.store, 'list')
    await f.service.reconcile()
    expect(reads.mock.calls.map(([filter]) => filter)).toEqual(expect.arrayContaining([{ kind: 'subscription', status: 'waiting' }, { kind: 'subscription', status: 'queued' }]))
    expect(reads.mock.calls.every(([filter]) => filter.status === 'waiting' || filter.status === 'queued')).toBe(true)
  })

  it('refreshes shared catalog availability after 30 seconds in a long batch', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    await f.service.subscribe(other, input)
    f.stock()
    f.gateway.variant.mockClear()
    f.mail.send.mockImplementation(async () => { f.advance(31_000); return { id: 'provider-1' } })
    await f.service.reconcile()
    expect(f.gateway.variant).toHaveBeenCalledTimes(2)
    expect(f.mail.send).toHaveBeenCalledTimes(2)
  })

  it('allows a new generation only after sold out and isolates old receipts', async () => {
    const f = fixture()
    const first = await f.service.subscribe(customer, input)
    f.stock()
    await f.service.reconcile()
    const delivery = (await f.deliveries())[0]!
    await expect(f.service.subscribe(customer, input)).rejects.toMatchObject({ statusCode: 409 })
    f.gateway.variant.mockResolvedValue(soldOut)
    const next = await f.service.subscribe(customer, input)
    expect(next.id).toBe(first.id)
    await f.service.receipt(receipt(delivery, 'email.bounced', 1_800_000_001_000))
    expect((await f.service.list(customer))[0]?.status).toBe('waiting')
    f.stock()
    await f.service.reconcile()
    expect(new Set((await f.deliveries()).map(d => d.id)).size).toBe(2)
  })

  it('retries an immutable message after restart and stops ambiguity at 23 hours', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    f.mail.send.mockRejectedValue(new Error('network ambiguity'))
    await f.service.reconcile()
    const delivery = (await f.deliveries())[0]!
    expect(delivery.status).toBe('sending')
    f.gateway.variant.mockResolvedValue({ ...soldOut, title: 'Changed title', available: true, inStock: true })
    f.mail.from = 'Changed <new@example.com>'
    f.advance(60_000)
    await f.create().retry(delivery.id)
    expect(f.mail.send.mock.calls[1]).toEqual(f.mail.send.mock.calls[0])
    f.advance(23 * 3_600_000)
    await f.create().retry(delivery.id)
    expect(f.mail.send).toHaveBeenCalledTimes(2)
    expect((await f.deliveries())[0]?.status).toBe('uncertain')
    expect((await f.service.list(customer))[0]?.status).toBe('uncertain')
  })

  it('cancels queued retries and never submits after cancellation', async () => {
    const f = fixture()
    const sub = await f.service.subscribe(customer, input)
    f.stock()
    f.mail.send.mockRejectedValue(new Error('timeout'))
    await f.service.reconcile()
    const delivery = (await f.deliveries())[0]!
    await f.service.cancel(customer, sub.id)
    f.advance(60_000)
    await f.create().retry(delivery.id)
    expect(f.mail.send).toHaveBeenCalledTimes(1)
    expect((await f.deliveries())[0]?.status).toBe('cancelled')
  })

  it('does not resubmit accepted mail after writeback failure and stops unsafe restart recovery', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    f.store.failPut = record => record.kind === 'delivery' && record.status === 'accepted'
    await expect(f.service.reconcile()).rejects.toMatchObject({ statusCode: 503 })
    const delivery = (await f.deliveries())[0]!
    await expect(f.service.retry(delivery.id)).rejects.toMatchObject({ statusCode: 503 })
    expect(f.mail.send).toHaveBeenCalledTimes(1)
    // A new store handle represents a process without the volatile acceptance hint.
    const restartStore = { get: f.store.get.bind(f.store), put: f.store.put.bind(f.store), list: f.store.list.bind(f.store) }
    f.advance(24 * 3_600_000)
    f.store.failPut = undefined
    await f.create(true, restartStore).retry(delivery.id)
    expect(f.mail.send).toHaveBeenCalledTimes(1)
    expect((await f.deliveries())[0]?.status).toBe('uncertain')
  })

  it.each(['email.bounced', 'email.complained', 'email.failed'])('does not regress %s with delayed acceptance/delivery receipts', async type => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    await f.service.reconcile()
    const delivery = (await f.deliveries())[0]!
    await f.service.receipt(receipt(delivery, type, 1_800_000_010_000))
    await f.service.receipt(receipt(delivery, 'email.sent', 1_800_000_001_000))
    await f.service.receipt(receipt(delivery, 'email.delivered', 1_800_000_005_000))
    expect((await f.deliveries())[0]?.status).toBe(type.slice(6))
    expect((await f.service.list(customer))[0]?.status).toBe('failed')
  })

  it('accepts delivered receipt without a provider writeback and rejects mismatching provider IDs', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    f.mail.send.mockRejectedValue(new Error('timeout'))
    await f.service.reconcile()
    const delivery = (await f.deliveries())[0]!
    await f.service.receipt(receipt(delivery, 'email.delivered', 1_800_000_005_000))
    await f.service.receipt({ ...receipt(delivery, 'email.bounced', 1_800_000_010_000), providerId: 'wrong-provider' })
    await f.service.retry(delivery.id)
    expect((await f.deliveries())[0]).toMatchObject({ status: 'delivered', providerId: 'provider-1' })
    expect(f.mail.send).toHaveBeenCalledTimes(1)
  })

  it('treats a provider suppression receipt as a terminal failure', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    await f.service.reconcile()
    const delivery = (await f.deliveries())[0]!
    await f.service.receipt(receipt(delivery, 'email.suppressed', 1_800_000_005_000))
    await f.service.retry(delivery.id)
    expect((await f.deliveries())[0]?.status).toBe('failed')
    expect((await f.service.list(customer))[0]?.status).toBe('failed')
    expect(f.mail.send).toHaveBeenCalledTimes(1)
  })

  it('stops deleted products and customer records', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.gateway.variant.mockResolvedValue(null)
    await f.service.reconcile()
    expect((await f.service.list(customer))[0]?.status).toBe('unavailable')
    expect(f.mail.send).not.toHaveBeenCalled()
  })

  it('stops a deleted customer before submitting a stocked item', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    f.gateway.customerEmail.mockResolvedValue(null)
    await f.service.reconcile()
    expect((await f.service.list(customer))[0]?.status).toBe('unavailable')
    expect(await f.deliveries()).toHaveLength(0)
    expect(f.mail.send).not.toHaveBeenCalled()
  })

  it('recovers a prepared message after queue write fails without constructing a second delivery', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    f.store.failPut = record => record.kind === 'subscription' && record.status === 'queued'
    await expect(f.service.reconcile()).rejects.toMatchObject({ statusCode: 503 })
    const delivery = (await f.deliveries())[0]!
    expect(delivery.status).toBe('prepared')
    expect(f.mail.send).not.toHaveBeenCalled()
    f.store.failPut = undefined
    await f.create().retry(delivery.id)
    expect(f.mail.send).toHaveBeenCalledTimes(1)
    expect(await f.deliveries()).toHaveLength(1)
    expect((await f.service.list(customer))[0]?.status).toBe('notified')
  })

  it('uses the current account email before the first actual send of a prepared message', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    f.store.failPut = record => record.kind === 'subscription' && record.status === 'queued'
    await expect(f.service.reconcile()).rejects.toMatchObject({ statusCode: 503 })
    const delivery = (await f.deliveries())[0]!
    f.store.failPut = undefined
    f.gateway.customerEmail.mockResolvedValue('changed@example.com')
    await f.create().retry(delivery.id)
    expect(f.mail.send.mock.calls[0]?.[0].to).toBe('changed@example.com')
    expect((await f.deliveries())[0]?.message.to).toBe('changed@example.com')
  })

  it('stops ambiguous retries when the account email changes without rewriting the attempted message', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    f.mail.send.mockRejectedValue(new Error('timeout'))
    await f.service.reconcile()
    const delivery = (await f.deliveries())[0]!
    f.gateway.customerEmail.mockResolvedValue('changed@example.com')
    f.advance(60_000)
    await f.create().retry(delivery.id)
    expect(f.mail.send).toHaveBeenCalledTimes(1)
    expect((await f.deliveries())[0]).toMatchObject({ status: 'uncertain', nextAttemptAt: null, message: delivery.message })
    expect((await f.service.list(customer))[0]?.status).toBe('uncertain')
  })

  it('does not send while stock is available only through backordering', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.gateway.variant.mockResolvedValue({ ...soldOut, available: true, inStock: false })
    await f.service.reconcile()
    expect((await f.service.list(customer))[0]?.status).toBe('waiting')
    expect(f.mail.send).not.toHaveBeenCalled()
  })

  it('never contacts the provider unless the sending marker was durably saved', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    f.store.failPut = record => record.kind === 'delivery' && record.status === 'sending'
    await expect(f.service.reconcile()).rejects.toMatchObject({ statusCode: 503 })
    expect(f.mail.send).not.toHaveBeenCalled()
    expect((await f.deliveries())[0]?.firstAttemptAt).toBeNull()
  })

  it('repairs a notified subscription writeback before checking a subsequently removed product', async () => {
    const f = fixture()
    await f.service.subscribe(customer, input)
    f.stock()
    f.store.failPut = record => record.kind === 'subscription' && record.status === 'notified'
    await expect(f.service.reconcile()).rejects.toMatchObject({ statusCode: 503 })
    expect((await f.deliveries())[0]?.status).toBe('accepted')
    f.store.failPut = undefined
    f.gateway.variant.mockResolvedValue(null)
    await f.create().reconcile()
    expect((await f.service.list(customer))[0]?.status).toBe('notified')
    expect(f.mail.send).toHaveBeenCalledTimes(1)
  })

  it('never exposes storage errors or privately persisted mail in account results', async () => {
    const f = fixture()
    f.store.failPut = () => true
    await expect(f.service.subscribe(customer, input)).rejects.toMatchObject({ statusCode: 503, message: 'Restock reminders are temporarily unavailable. Please retry.' })
  })
})
