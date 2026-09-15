import type { EventRecord, RestockStore } from './contracts'

/** Durable acceptance before acknowledgement; duplicate delivery does not move its due time. */
export function createRestockInbox(store: RestockStore, wake: (event: EventRecord) => void) {
  const pending = new Map<string, Promise<unknown>>()
  return async (event: EventRecord): Promise<void> => {
    const work = (pending.get(event.id) ?? Promise.resolve()).catch(() => {}).then(async () => {
      const existing = await store.get<EventRecord>(event.id)
      if (existing) { if (existing.status === 'pending') wake(existing); return }
      await store.put(event)
      wake(event)
    })
    pending.set(event.id, work)
    try { await work } finally { if (pending.get(event.id) === work) pending.delete(event.id) }
  }
}
