import { describe, expect, it } from 'vitest'
import {
  mapShopifyRestockRecord,
  toShopifyRestockFields,
} from '~~/services/adapters/restock.adapter'
import type { RestockRecord } from '~~/server/utils/restock/contracts'

const subscription: RestockRecord = {
  kind: 'subscription',
  id: 'subscription:customer-7:variant-9',
  customerId: 'gid://shopify/Customer/7',
  generation: 'generation-1',
  inventoryItemId: 'gid://shopify/InventoryItem/8',
  variantId: 'gid://shopify/ProductVariant/9',
  productId: 'gid://shopify/Product/10',
  title: 'Winter Gloves',
  variantTitle: 'Black / M',
  image: 'https://cdn.shopify.com/gloves.jpg',
  productUrl: 'https://www.ozero.com/ja/product/winter-gloves?variant=gid%3A%2F%2Fshopify%2FProductVariant%2F9',
  locale: 'ja',
  country: 'JP',
  status: 'waiting',
  createdAt: 1_700_000_000_000,
  expiresAt: 1_707_776_000_000,
}

describe('Shopify restock record adapter', () => {
  it('roundtrips the authoritative JSON payload with filter indexes', () => {
    const fields = toShopifyRestockFields(subscription)

    expect(Object.fromEntries(fields.map(field => [field.key, field.value]))).toMatchObject({
      record_id: subscription.id,
      kind: 'subscription',
      customer_id: subscription.customerId,
      variant_id: subscription.variantId,
      inventory_item_id: subscription.inventoryItemId,
      product_id: subscription.productId,
      status: 'waiting',
      provider_id: '-',
    })
    expect(fields.some(field => field.key === 'id')).toBe(false)
    expect(mapShopifyRestockRecord({ fields })).toEqual(subscription)
  })

  it('roundtrips delivery and event records without inventing absent indexes', () => {
    const records: RestockRecord[] = [
      {
        kind: 'delivery', id: 'delivery-1', subscriptionId: subscription.id, generation: 'generation-1',
        customerId: subscription.customerId, status: 'prepared',
        message: { from: 'OZERO <stock@example.com>', to: 'member@example.com', subject: 'Back in stock', text: 'Text', html: '<p>Text</p>', idempotencyKey: 'delivery-1' },
        firstAttemptAt: null, attempts: 0, nextAttemptAt: null, providerId: null, updatedAt: 1_700_000_000_000,
      },
      {
        kind: 'event', id: 'event-1', status: 'pending', topic: 'inventory_levels/update',
        inventoryItemId: 'gid://shopify/InventoryItem/8', productId: 'gid://shopify/Product/10',
        createdAt: 1_700_000_000_000, dueAt: 1_700_000_030_000,
      },
    ]

    for (const record of records) {
      const fields = toShopifyRestockFields(record)
      expect(mapShopifyRestockRecord({ fields })).toEqual(record)
    }
  })

  it('rejects a malformed immutable sender in a delivery payload', () => {
    const record = {
      kind: 'delivery', id: 'delivery-1', subscriptionId: subscription.id, generation: 'generation-1',
      customerId: subscription.customerId, status: 'prepared',
      message: { from: 7, to: 'member@example.com', subject: 'Back in stock', text: 'Text', html: '<p>Text</p>', idempotencyKey: 'delivery-1' },
      firstAttemptAt: null, attempts: 0, nextAttemptAt: null, providerId: null, updatedAt: 1_700_000_000_000,
    } as unknown as RestockRecord

    expect(() => toShopifyRestockFields(record)).toThrow(/invalid restock record/i)
  })

  it('rejects malformed payloads and mismatched index fields', () => {
    const fields = toShopifyRestockFields(subscription)
    const malformed = fields.map(field => field.key === 'payload' ? { ...field, value: '{' } : field)
    const mismatched = fields.map(field => field.key === 'customer_id' ? { ...field, value: 'gid://shopify/Customer/99' } : field)

    expect(() => mapShopifyRestockRecord({ fields: malformed })).toThrow(/invalid restock record/i)
    expect(() => mapShopifyRestockRecord({ fields: mismatched })).toThrow(/invalid restock record/i)
  })
})
