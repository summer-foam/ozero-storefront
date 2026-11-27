import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { CustomerAuthError } from '../shopify/customer-auth'
import { matchesShopifyWebhookShop } from '../shopify/webhook-shop'
import type { EventRecord } from './contracts'

const bad = () => new CustomerAuthError(401, 'Invalid webhook.')
const eventHash = (value: string) => createHash('sha256').update(value).digest('hex')
const validId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(value)
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw bad()
  return value as Record<string, unknown>
}
function matches(expected: Buffer, encoded: string) {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(encoded)) return false
  const received = Buffer.from(encoded, 'base64')
  return expected.length === received.length && timingSafeEqual(expected, received)
}
export function parseShopifyRestockEvent(raw: Buffer, headers: { signature?: string; shop?: string; topic?: string; eventId?: string }, config: { secret: string; storeDomain: string; allowedShopDomains?: readonly string[]; now?: number; coalesceMs?: number }): EventRecord {
  const allowedDomains = config.allowedShopDomains?.length ? config.allowedShopDomains : config.storeDomain ? [config.storeDomain] : []
  if (!raw.length || raw.length > 2_000_000 || !config.secret || !allowedDomains.length || !matchesShopifyWebhookShop(headers.shop, allowedDomains) || !validId(headers.eventId)
    || !matches(createHmac('sha256', config.secret).update(raw).digest(), headers.signature ?? '')) throw bad()
  const topic = headers.topic ?? ''
  if (!['inventory_levels/update', 'products/update', 'products/delete', 'customers/delete'].includes(topic)) throw new CustomerAuthError(400, 'Unsupported webhook.')
  let body: Record<string, unknown>
  try { body = object(JSON.parse(raw.toString('utf8').replace(/("(?:id|inventory_item_id)"\s*:\s*)(\d+)(?=\s*[,}])/g, '$1"$2"'))) } catch { throw bad() }
  const now = config.now ?? Date.now()
  const record: EventRecord = { kind: 'event', id: `event-${eventHash(`shopify:${topic}:${headers.eventId}`)}`, status: 'pending', topic, createdAt: now, dueAt: now + (config.coalesceMs ?? 30_000) }
  const id = topic === 'inventory_levels/update' ? body.inventory_item_id : body.id
  if (typeof id !== 'string' || !/^[1-9]\d{0,24}$/.test(id)) throw bad()
  if (topic === 'inventory_levels/update') record.inventoryItemId = `gid://shopify/InventoryItem/${id}`
  else if (topic.startsWith('products/')) record.productId = `gid://shopify/Product/${id}`
  else record.customerId = `gid://shopify/Customer/${id}`
  return record
}

/** Svix v1 verification per its documented wire format; no parsed/re-serialized body. */
export function parseResendRestockEvent(raw: Buffer, headers: { id?: string; timestamp?: string; signature?: string }, secret: string, now = Date.now()): EventRecord {
  if (!raw.length || raw.length > 256_000 || !validId(headers.id) || !/^\d{10,11}$/.test(headers.timestamp ?? '')
    || Math.abs(now / 1000 - Number(headers.timestamp)) > 300 || !/^whsec_[A-Za-z0-9+/]+=*$/.test(secret)) throw bad()
  const key = Buffer.from(secret.slice(6), 'base64')
  if (key.length < 16) throw bad()
  const expected = createHmac('sha256', key).update(`${headers.id}.${headers.timestamp}.`).update(raw).digest()
  if (!(headers.signature ?? '').split(' ').some(part => part.startsWith('v1,') && matches(expected, part.slice(3)))) throw bad()
  let body: Record<string, unknown>, data: Record<string, unknown>
  try { body = object(JSON.parse(raw.toString('utf8'))); data = object(body.data) } catch { throw bad() }
  const type = String(body.type)
  if (!['email.sent', 'email.delivered', 'email.bounced', 'email.complained', 'email.failed', 'email.delivery_delayed', 'email.suppressed'].includes(type)) throw new CustomerAuthError(400, 'Unsupported webhook.')
  if (typeof data.email_id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(data.email_id)) throw bad()
  const receiptAt = Date.parse(String(body.created_at))
  if (!Number.isFinite(receiptAt) || receiptAt > now + 300_000) throw bad()
  let tag: unknown
  if (Array.isArray(data.tags)) tag = data.tags.find(t => t && typeof t === 'object' && t.name === 'restock_delivery')?.value
  else if (data.tags && typeof data.tags === 'object') tag = (data.tags as Record<string, unknown>).restock_delivery
  if (tag !== undefined && (typeof tag !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(tag))) throw bad()
  return { kind: 'event', id: `event-${eventHash(`resend:${headers.id}`)}`, status: 'pending', topic: 'resend', providerId: data.email_id, ...(typeof tag === 'string' ? { deliveryId: tag } : {}), receiptType: type, receiptAt, createdAt: now, dueAt: now }
}

export function parsePlunkRestockEvent(raw: Buffer, authorization: string | undefined, secret: string, now = Date.now()): EventRecord {
  if (!raw.length || raw.length > 256_000 || secret.length < 24 || !authorization?.startsWith('Bearer ')) throw bad()
  const supplied = authorization.slice(7)
  const expectedHash = createHash('sha256').update(secret).digest()
  const suppliedHash = createHash('sha256').update(supplied).digest()
  if (!timingSafeEqual(expectedHash, suppliedHash)) throw bad()
  let body: Record<string, unknown>
  try { body = object(JSON.parse(raw.toString('utf8'))) } catch { throw bad() }
  if (body.sourceType !== 'TRANSACTIONAL' || !validId(body.emailId)) throw bad()
  const event = String(body.event)
  const bounceType = body.bounceType === undefined ? undefined : String(body.bounceType)
  const receiptTypes: Record<string, string> = {
    'email.sent': 'email.sent',
    'email.delivery': 'email.delivered',
    'email.complaint': 'email.complained',
  }
  let receiptType = receiptTypes[event]
  if (event === 'email.bounce') {
    if (bounceType === 'Permanent') receiptType = 'email.bounced'
    else if (bounceType === 'Transient') receiptType = 'email.delivery_delayed'
    else throw bad()
  }
  if (!receiptType) throw new CustomerAuthError(400, 'Unsupported webhook.')
  const receiptAt = Date.parse(String(body.occurredAt))
  if (!Number.isFinite(receiptAt) || receiptAt > now + 300_000) throw bad()
  const unique = `plunk:${event}:${body.emailId}:${receiptAt}:${bounceType || ''}`
  return {
    kind: 'event', id: `event-${eventHash(unique)}`, status: 'pending', topic: 'plunk', providerId: body.emailId,
    receiptType, receiptAt, createdAt: now, dueAt: now,
  }
}
