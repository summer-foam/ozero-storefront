import type { DeliveryRecord, EventRecord, RestockRecord, RestockService, RestockStore } from './contracts'

/** One process owns this scheduler and the service's subscription locks. Durable state stays in Shopify. */
export function createRestockScheduler(options: {
  store: RestockStore; service: RestockService; reconcileMs: number; coalesceMs: number
  now?: () => number; onError?: () => void; sendingEnabled?: boolean
}) {
  const { store, service } = options
  const now = options.now ?? Date.now
  const events = new Map<string, EventRecord>()
  const deliveries = new Map<string, number>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let started = false, stopped = false, running = false, recovering = false
  let nextSweep = Infinity, recoverAt = Infinity
  const eventKey = (e: EventRecord) => e.inventoryItemId ? `inventory:${e.inventoryItemId}` : e.productId ? `product:${e.productId}` : e.customerId ? `customer:${e.customerId}` : e.id

  function arm() {
    if (timer) clearTimeout(timer)
    if (!started || stopped || running) return
    const due = Math.min(recovering ? Infinity : nextSweep, recoverAt, ...deliveries.values(), ...[...events.values()].map(e => e.dueAt))
    if (!Number.isFinite(due)) return
    timer = setTimeout(() => { void tick() }, Math.min(Math.max(0, due - now()), 2_147_000_000))
    timer.unref?.()
  }
  function observe(record: RestockRecord) {
    if (record.kind === 'event') {
      if (record.status === 'done') events.delete(record.id)
      else {
        const key = eventKey(record)
        // A fixed window from the first event prevents continuous updates starving a variant.
        const dueAt = Math.min(record.dueAt, ...[...events.values()].filter(e => eventKey(e) === key).map(e => e.dueAt))
        events.set(record.id, { ...record, dueAt })
      }
    } else if (record.kind === 'delivery') {
      if (options.sendingEnabled !== false && ['prepared', 'sending'].includes(record.status)) deliveries.set(record.id, record.nextAttemptAt ?? now())
      else deliveries.delete(record.id)
    }
    arm()
  }
  async function restore() {
    // Only pending records, never historical delivered mail or all customers.
    const result = await Promise.all([
      store.list<EventRecord>({ kind: 'event', status: 'pending' }),
      options.sendingEnabled === false ? [] : store.list<DeliveryRecord>({ kind: 'delivery', status: 'prepared' }),
      options.sendingEnabled === false ? [] : store.list<DeliveryRecord>({ kind: 'delivery', status: 'sending' }),
    ])
    for (const rows of result) for (const row of rows) observe(row)
  }
  async function processEvents(batch: EventRecord[]) {
    const first = batch[0]!
    try {
      if (first.receiptType) await service.receipt(first)
      else if (first.customerId) {
        for (const subscription of await service.list(first.customerId)) {
          if (['waiting', 'queued', 'uncertain'].includes(subscription.status)) await service.cancel(first.customerId, subscription.id)
        }
      } else await service.reconcile(first.inventoryItemId ? { inventoryItemId: first.inventoryItemId } : { productId: first.productId })
      for (const event of batch) { await store.put({ ...event, status: 'done' }); events.delete(event.id) }
    } catch {
      options.onError?.()
      for (const event of batch) {
        const retry = { ...event, dueAt: now() + 60_000 }
        events.set(event.id, retry)
        // The original pending row still restores safely if this write also fails.
        await store.put(retry).catch(() => {})
      }
    }
  }
  async function tick() {
    if (running || stopped) return
    running = true
    try {
      if (recoverAt <= now()) {
        try { await restore(); recoverAt = Infinity; recovering = false }
        catch { recoverAt = now() + 60_000; options.onError?.() }
      }
      if (!recovering && nextSweep <= now()) {
        try { await service.reconcile(); nextSweep = now() + options.reconcileMs }
        catch { nextSweep = now() + 60_000; options.onError?.() }
      }
      const groups = new Map<string, EventRecord[]>()
      for (const event of events.values()) {
        if (event.dueAt > now()) continue
        const key = eventKey(event)
        groups.set(key, [...(groups.get(key) ?? []), event])
      }
      for (const batch of groups.values()) { if (!stopped) await processEvents(batch) }
      for (const [id, due] of [...deliveries]) {
        if (stopped || due > now()) continue
        deliveries.delete(id)
        try {
          await service.retry(id)
          const updated = await store.get<DeliveryRecord>(id)
          if (updated) observe(updated)
        } catch { deliveries.set(id, now() + 60_000); options.onError?.() }
      }
    } finally { running = false; arm() }
  }
  async function start() {
    if (started) return
    started = true; stopped = false; nextSweep = now(); recoverAt = now(); recovering = true
    await tick()
  }
  function stop() { stopped = true; if (timer) clearTimeout(timer) }
  return { start, stop, observe }
}
