import type { RestockRecord } from '~~/server/utils/restock/contracts'

export interface ShopifyRestockField {
  key: string
  value: string
}

export interface ShopifyRestockMetaobject {
  fields?: unknown
}

export class RestockRecordDataError extends Error {
  constructor() {
    super('Shopify returned an invalid restock record.')
    this.name = 'RestockRecordDataError'
  }
}

const SUBSCRIPTION_STATUSES = new Set(['waiting', 'queued', 'notified', 'cancelled', 'expired', 'unavailable', 'failed', 'uncertain'])
const DELIVERY_STATUSES = new Set(['prepared', 'sending', 'accepted', 'delivered', 'failed', 'uncertain', 'cancelled', 'bounced', 'complained'])
const EVENT_STATUSES = new Set(['pending', 'done'])
const LOCALES = new Set(['en', 'ja', 'ko'])
const INDEX_KEYS = ['record_id', 'kind', 'customer_id', 'variant_id', 'inventory_item_id', 'product_id', 'status', 'provider_id'] as const
const ABSENT_INDEX_VALUE = '-'

function object(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function string(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function optionalString(record: Record<string, unknown>, key: string): boolean {
  return record[key] === undefined || string(record[key])
}

function timestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function nullableTimestamp(value: unknown): value is number | null {
  return value === null || timestamp(value)
}

function validMessage(value: unknown): boolean {
  return object(value)
    && (value.from === undefined || string(value.from))
    && string(value.to)
    && string(value.subject)
    && typeof value.text === 'string'
    && typeof value.html === 'string'
    && string(value.idempotencyKey)
}

function validSubscription(record: Record<string, unknown>): boolean {
  return record.kind === 'subscription'
    && string(record.id)
    && string(record.customerId)
    && string(record.generation)
    && string(record.inventoryItemId)
    && string(record.variantId)
    && string(record.productId)
    && string(record.title)
    && typeof record.variantTitle === 'string'
    && typeof record.image === 'string'
    && string(record.productUrl)
    && LOCALES.has(String(record.locale))
    && string(record.country)
    && SUBSCRIPTION_STATUSES.has(String(record.status))
    && timestamp(record.createdAt)
    && timestamp(record.expiresAt)
}

function validDelivery(record: Record<string, unknown>): boolean {
  return record.kind === 'delivery'
    && string(record.id)
    && string(record.subscriptionId)
    && string(record.generation)
    && string(record.customerId)
    && DELIVERY_STATUSES.has(String(record.status))
    && validMessage(record.message)
    && nullableTimestamp(record.firstAttemptAt)
    && Number.isInteger(record.attempts)
    && Number(record.attempts) >= 0
    && nullableTimestamp(record.nextAttemptAt)
    && (record.providerId === null || string(record.providerId))
    && timestamp(record.updatedAt)
    && (record.receiptAt === undefined || timestamp(record.receiptAt))
}

function validEvent(record: Record<string, unknown>): boolean {
  return record.kind === 'event'
    && string(record.id)
    && EVENT_STATUSES.has(String(record.status))
    && string(record.topic)
    && optionalString(record, 'customerId')
    && optionalString(record, 'inventoryItemId')
    && optionalString(record, 'productId')
    && optionalString(record, 'providerId')
    && optionalString(record, 'deliveryId')
    && optionalString(record, 'receiptType')
    && (record.receiptAt === undefined || timestamp(record.receiptAt))
    && timestamp(record.createdAt)
    && timestamp(record.dueAt)
}

function assertRestockRecord(value: unknown): asserts value is RestockRecord {
  if (!object(value) || (!validSubscription(value) && !validDelivery(value) && !validEvent(value))) {
    throw new RestockRecordDataError()
  }
}

function indexValues(record: RestockRecord): Record<(typeof INDEX_KEYS)[number], string> {
  return {
    record_id: record.id,
    kind: record.kind,
    customer_id: 'customerId' in record ? String(record.customerId ?? ABSENT_INDEX_VALUE) : ABSENT_INDEX_VALUE,
    variant_id: record.kind === 'subscription' ? record.variantId : ABSENT_INDEX_VALUE,
    inventory_item_id: 'inventoryItemId' in record ? String(record.inventoryItemId ?? ABSENT_INDEX_VALUE) : ABSENT_INDEX_VALUE,
    product_id: 'productId' in record ? String(record.productId ?? ABSENT_INDEX_VALUE) : ABSENT_INDEX_VALUE,
    status: record.status,
    provider_id: 'providerId' in record ? String(record.providerId ?? ABSENT_INDEX_VALUE) : ABSENT_INDEX_VALUE,
  }
}

export function toShopifyRestockFields(record: RestockRecord): ShopifyRestockField[] {
  assertRestockRecord(record)
  const indexes = indexValues(record)
  return [
    ...INDEX_KEYS.map(key => ({ key, value: indexes[key] })),
    { key: 'payload', value: JSON.stringify(record) },
  ]
}

export function mapShopifyRestockRecord(metaobject: ShopifyRestockMetaobject): RestockRecord {
  try {
    if (!Array.isArray(metaobject.fields)) throw new RestockRecordDataError()
    const fields = new Map<string, string>()
    for (const field of metaobject.fields) {
      if (!object(field) || typeof field.key !== 'string' || typeof field.value !== 'string' || fields.has(field.key)) {
        throw new RestockRecordDataError()
      }
      fields.set(field.key, field.value)
    }
    const payload = fields.get('payload')
    if (payload === undefined) throw new RestockRecordDataError()
    const record: unknown = JSON.parse(payload)
    assertRestockRecord(record)
    const indexes = indexValues(record)
    for (const key of INDEX_KEYS) {
      if (fields.get(key) !== indexes[key]) throw new RestockRecordDataError()
    }
    return record
  } catch (error) {
    if (error instanceof RestockRecordDataError) throw error
    throw new RestockRecordDataError()
  }
}
