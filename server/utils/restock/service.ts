import { createHash, randomUUID } from 'node:crypto'
import type { RestockSubscribeInput, RestockSubscription } from '~~/types/restock'
import { CustomerAuthError } from '../shopify/customer-auth'
import { buildRestockMessage, restockDeliveryId } from './mail'
import type { DeliveryRecord, RestockGateway, RestockMail, RestockService, RestockStore, RestockVariant, SubscriptionRecord } from './contracts'

const lifetime = 90 * 86_400_000
const ambiguityWindow = 23 * 3_600_000
const pending = new Map<string, Promise<unknown>>()
// Only a writeback optimization. Shopify's durable sending marker + the bounded
// idempotency window remain the recovery protocol after this process exits.
const acceptedHints = new WeakMap<RestockStore, Map<string, string>>()
async function locked<T>(id: string, work: () => Promise<T>): Promise<T> {
  const next = (pending.get(id) ?? Promise.resolve()).catch(() => {}).then(work)
  pending.set(id, next)
  try { return await next } finally { if (pending.get(id) === next) pending.delete(id) }
}
async function safe<T>(work: () => Promise<T>): Promise<T> {
  try { return await work() } catch (error) {
    if (error instanceof CustomerAuthError) throw error
    throw new CustomerAuthError(503, 'Restock reminders are temporarily unavailable. Please retry.')
  }
}
function publicSubscription(record: SubscriptionRecord): RestockSubscription {
  const { id, variantId, productId, title, variantTitle, image, productUrl, locale, country, status, createdAt, expiresAt } = record
  return { id, variantId, productId, title, variantTitle, image, productUrl, locale, country, status, createdAt, expiresAt }
}
function assertCustomer(customerId: string) {
  if (!/^gid:\/\/shopify\/Customer\/\d+$/.test(customerId)) throw new CustomerAuthError(401, 'Please sign in again.')
}
const isActive = (sub: SubscriptionRecord) => sub.status === 'waiting' || sub.status === 'queued'
const isPending = (delivery: DeliveryRecord) => delivery.status === 'prepared' || delivery.status === 'sending'
const outcome = (delivery: DeliveryRecord): RestockSubscription['status'] | null => {
  if (['accepted', 'delivered'].includes(delivery.status)) return 'notified'
  if (['bounced', 'complained', 'failed'].includes(delivery.status)) return 'failed'
  if (delivery.status === 'uncertain') return 'uncertain'
  return null
}

export interface RestockServiceOptions {
  store: RestockStore; gateway: RestockGateway; mail: RestockMail
  now?: () => number; newId?: () => string; sendingEnabled: boolean; siteUrl: string
}

export function createRestockService({ store, gateway, mail, now = Date.now, newId = randomUUID, sendingEnabled, siteUrl }: RestockServiceOptions): RestockService {
  let accepted = acceptedHints.get(store)
  if (!accepted) { accepted = new Map(); acceptedHints.set(store, accepted) }

  async function applyOutcome(delivery: DeliveryRecord, sub: SubscriptionRecord | null) {
    const status = outcome(delivery)
    if (sub && sub.generation === delivery.generation && sub.status !== 'cancelled' && status && sub.status !== status) await store.put({ ...sub, status })
  }
  async function stopDelivery(delivery: DeliveryRecord) {
    if (isPending(delivery)) await store.put({ ...delivery, status: 'cancelled', nextAttemptAt: null, updatedAt: now() })
  }
  async function expire(sub: SubscriptionRecord) {
    if (isActive(sub) && sub.expiresAt <= now()) {
      sub = { ...sub, status: 'expired' }
      await store.put(sub)
      const delivery = await store.get<DeliveryRecord>(restockDeliveryId(sub))
      if (delivery?.kind === 'delivery') await stopDelivery(delivery)
    }
    return sub
  }

  /** Caller holds the subscription lock through durable state transitions and submission. */
  async function submit(delivery: DeliveryRecord, sub: SubscriptionRecord | null, variant?: RestockVariant | null) {
    if (!isPending(delivery)) { await applyOutcome(delivery, sub); return }
    // Repair known acceptance without another provider request, even if sending is paused.
    const providerId = accepted!.get(delivery.id)
    if (providerId) {
      const confirmed: DeliveryRecord = { ...delivery, status: 'accepted', providerId, nextAttemptAt: null, updatedAt: now() }
      await store.put(confirmed)
      accepted!.delete(delivery.id)
      await applyOutcome(confirmed, sub)
      return
    }
    if (!sub || sub.generation !== delivery.generation || !isActive(sub) || sub.expiresAt <= now()) {
      if (sub) await expire(sub)
      await stopDelivery(delivery)
      return
    }
    if (!sendingEnabled) return
    if (delivery.firstAttemptAt !== null && now() - delivery.firstAttemptAt >= ambiguityWindow) {
      delivery = { ...delivery, status: 'uncertain', nextAttemptAt: null, updatedAt: now() }
      await store.put(delivery)
      await applyOutcome(delivery, sub)
      return
    }
    if (delivery.nextAttemptAt !== null && delivery.nextAttemptAt > now()) return
    const current = variant === undefined ? await gateway.variant(sub.variantId, sub.country, sub.locale) : variant
    const email = await gateway.customerEmail(sub.customerId)
    if (!current || !current.tracked || !email) {
      await store.put({ ...sub, status: 'unavailable' })
      await stopDelivery(delivery)
      return
    }
    if (email !== delivery.message.to) {
      if (delivery.firstAttemptAt !== null) {
        // The former address may already have received the attempted message.
        // Never change an attempted payload or submit again to an old address.
        delivery = { ...delivery, status: 'uncertain', nextAttemptAt: null, updatedAt: now() }
        await store.put(delivery)
        await applyOutcome(delivery, sub)
        return
      }
      // No provider request has happened yet. Capture the current account
      // recipient in the same durable write as the first sending marker.
      delivery = { ...delivery, message: { ...delivery.message, to: email } }
    }
    if (!current.available || !current.inStock) {
      // A message already attempted remains immutable, but waits for stock before
      // re-submission. Its ambiguity deadline is never extended.
      await store.put({ ...delivery, nextAttemptAt: now() + 3_600_000, updatedAt: now() })
      return
    }
    const attemptedAt = now()
    delivery = { ...delivery, status: 'sending', firstAttemptAt: delivery.firstAttemptAt ?? attemptedAt, attempts: delivery.attempts + 1, nextAttemptAt: attemptedAt + Math.min(3_600_000, 60_000 * 2 ** Math.min(delivery.attempts, 6)), updatedAt: attemptedAt }
    await store.put(delivery)
    let result: { id: string }
    try { result = await mail.send(structuredClone(delivery.message), delivery.id) } catch {
      // The request may have been accepted. Keep the durable marker and retry
      // the identical message/key only within the conservative window.
      return
    }
    accepted!.set(delivery.id, result.id)
    const confirmed: DeliveryRecord = { ...delivery, status: 'accepted', providerId: result.id, nextAttemptAt: null, updatedAt: now() }
    await store.put(confirmed)
    accepted!.delete(delivery.id)
    await applyOutcome(confirmed, sub)
  }

  return {
    subscribe(customerId, input: RestockSubscribeInput) {
      return safe(async () => {
        assertCustomer(customerId)
        if (!input || !/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(input.variantId) || !['en', 'ja', 'ko'].includes(input.locale) || !/^[A-Z]{2}$/.test(input.country)) throw new CustomerAuthError(400, 'Choose a valid product option and market.')
        const id = `restock-sub-${createHash('sha256').update(`${customerId}\0${input.variantId}`).digest('hex')}`
        return locked(id, async () => {
          let existing = await store.get<SubscriptionRecord>(id)
          if (existing?.kind === 'subscription') {
            existing = await expire(existing)
            if (!['cancelled', 'notified', 'expired'].includes(existing.status)) return publicSubscription(existing)
          }
          const variant = await gateway.variant(input.variantId, input.country, input.locale)
          if (!variant || variant.variantId !== input.variantId || !variant.tracked || variant.available || variant.inStock) throw new CustomerAuthError(409, 'Restock reminders are available only for sold-out options.')
          const sub: SubscriptionRecord = {
            kind: 'subscription', id, customerId, generation: newId(), ...input,
            productId: variant.productId, inventoryItemId: variant.inventoryItemId, title: variant.title, variantTitle: variant.variantTitle, image: variant.image, productUrl: variant.productUrl,
            status: 'waiting', createdAt: now(), expiresAt: now() + lifetime,
          }
          await store.put(sub)
          return publicSubscription(sub)
        })
      })
    },
    list(customerId) {
      return safe(async () => {
        assertCustomer(customerId)
        const records = await store.list<SubscriptionRecord>({ kind: 'subscription', customerId })
        const result: RestockSubscription[] = []
        for (const record of records) {
          if (record.kind !== 'subscription' || record.customerId !== customerId) continue
          await locked(record.id, async () => {
            const current = await store.get<SubscriptionRecord>(record.id)
            if (current?.kind === 'subscription' && current.customerId === customerId) result.push(publicSubscription(await expire(current)))
          })
        }
        return result.sort((a, b) => b.createdAt - a.createdAt)
      })
    },
    cancel(customerId, id) {
      return safe(async () => {
        assertCustomer(customerId)
        await locked(id, async () => {
          const sub = await store.get<SubscriptionRecord>(id)
          if (!sub || sub.kind !== 'subscription' || sub.customerId !== customerId) throw new CustomerAuthError(404, 'Restock reminder not found.')
          await store.put({ ...sub, status: 'cancelled' })
          const delivery = await store.get<DeliveryRecord>(restockDeliveryId(sub))
          if (delivery?.kind === 'delivery') await stopDelivery(delivery)
        })
      })
    },
    reconcile(filter = {}) {
      return safe(async () => {
        const batches = await Promise.all(['waiting', 'queued'].map(status => store.list<SubscriptionRecord>({ kind: 'subscription', ...filter, status })))
        const subscriptions = new Map(batches.flat().map(sub => [sub.id, sub])).values()
        const catalog = new Map<string, { fetchedAt: number; query: Promise<RestockVariant | null> }>()
        for (const candidate of subscriptions) {
          if (candidate.kind !== 'subscription' || !isActive(candidate)
            || (filter.inventoryItemId && candidate.inventoryItemId !== filter.inventoryItemId)
            || (filter.productId && candidate.productId !== filter.productId)) continue
          await locked(candidate.id, async () => {
            let sub = await store.get<SubscriptionRecord>(candidate.id)
            if (!sub || sub.kind !== 'subscription' || !isActive(sub)) return
            const id = restockDeliveryId(sub)
            let delivery = await store.get<DeliveryRecord>(id)
            // Submission outcomes take precedence over later catalog changes or
            // expiry when repairing a failed subscription status write.
            if (delivery?.kind === 'delivery' && (!isPending(delivery) || accepted!.has(id))) {
              await submit(delivery, sub)
              return
            }
            sub = await expire(sub)
            if (!isActive(sub)) return
            const key = `${sub.variantId}\0${sub.country}\0${sub.locale}`
            let cached = catalog.get(key)
            if (!cached || now() - cached.fetchedAt >= 30_000) {
              cached = { fetchedAt: now(), query: gateway.variant(sub.variantId, sub.country, sub.locale) }
              catalog.set(key, cached)
            }
            const variant = await cached.query
            if (!variant || !variant.tracked) {
              await store.put({ ...sub, status: 'unavailable' })
              if (delivery?.kind === 'delivery') await stopDelivery(delivery)
              return
            }
            if (delivery?.kind === 'delivery') { await submit(delivery, sub, variant); return }
            if (!sendingEnabled || !variant.available || !variant.inStock) return
            const email = await gateway.customerEmail(sub.customerId)
            if (!email) { await store.put({ ...sub, status: 'unavailable' }); return }
            delivery = {
              kind: 'delivery', id, subscriptionId: sub.id, generation: sub.generation, customerId: sub.customerId, status: 'prepared',
              message: { ...buildRestockMessage(sub, email, siteUrl), ...(mail.from ? { from: mail.from } : {}) },
              firstAttemptAt: null, attempts: 0, nextAttemptAt: now(), providerId: null, updatedAt: now(),
            }
            await store.put(delivery)
            sub = { ...sub, status: 'queued' }
            await store.put(sub)
            await submit(delivery, sub, variant)
          })
        }
      })
    },
    retry(deliveryId) {
      return safe(async () => {
        const candidate = await store.get<DeliveryRecord>(deliveryId)
        if (!candidate || candidate.kind !== 'delivery') return
        await locked(candidate.subscriptionId, async () => {
          const delivery = await store.get<DeliveryRecord>(deliveryId)
          if (!delivery || delivery.kind !== 'delivery') return
          await submit(delivery, await store.get<SubscriptionRecord>(delivery.subscriptionId))
        })
      })
    },
    receipt(event) {
      return safe(async () => {
        const statuses: Record<string, DeliveryRecord['status']> = { 'email.sent': 'accepted', 'email.delivered': 'delivered', 'email.bounced': 'bounced', 'email.complained': 'complained', 'email.failed': 'failed', 'email.suppressed': 'failed' }
        const status = statuses[event.receiptType ?? '']
        if (!status || !event.providerId || !Number.isFinite(event.receiptAt)) return
        const candidates = event.deliveryId
          ? [await store.get<DeliveryRecord>(event.deliveryId)]
          : await store.list<DeliveryRecord>({ kind: 'delivery', providerId: event.providerId })
        for (const candidate of candidates) {
          if (!candidate || candidate.kind !== 'delivery') continue
          await locked(candidate.subscriptionId, async () => {
            const delivery = await store.get<DeliveryRecord>(candidate.id)
            if (!delivery || delivery.kind !== 'delivery' || (delivery.providerId && delivery.providerId !== event.providerId)) return
            if (delivery.receiptAt !== undefined && event.receiptAt! < delivery.receiptAt) return
            const rank: Partial<Record<DeliveryRecord['status'], number>> = { accepted: 1, delivered: 2, failed: 3, bounced: 4, complained: 5 }
            if ((rank[status] ?? 0) < (rank[delivery.status] ?? 0)) return
            const updated: DeliveryRecord = { ...delivery, status, providerId: event.providerId!, receiptAt: event.receiptAt, nextAttemptAt: null, updatedAt: now() }
            await store.put(updated)
            accepted!.delete(delivery.id)
            await applyOutcome(updated, await store.get<SubscriptionRecord>(delivery.subscriptionId))
          })
        }
      })
    },
  }
}
