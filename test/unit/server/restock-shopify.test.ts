import { describe, expect, it, vi } from 'vitest'
import type { ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import {
  createRestockGateway,
  createRestockStore,
  RESTOCK_ADMIN_VARIANT_QUERY,
  RESTOCK_METAOBJECT_GET_QUERY,
  RESTOCK_METAOBJECT_LIST_QUERY,
  RESTOCK_METAOBJECT_PUT_MUTATION,
  RESTOCK_STOREFRONT_VARIANT_QUERY,
} from '~~/server/utils/restock/shopify'
import { toShopifyRestockFields } from '~~/services/adapters/restock.adapter'
import { createRestockService } from '~~/server/utils/restock/service'
import type { RestockRecord, RestockStore } from '~~/server/utils/restock/contracts'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'

const subscription: RestockRecord = {
  kind: 'subscription', id: 'subscription-1', customerId: 'gid://shopify/Customer/7', generation: 'generation-1',
  inventoryItemId: 'gid://shopify/InventoryItem/8', variantId: 'gid://shopify/ProductVariant/9',
  productId: 'gid://shopify/Product/10', title: 'Winter Gloves', variantTitle: 'Black / M', image: '',
  productUrl: 'https://www.ozero.com/product/winter-gloves?variant=gid%3A%2F%2Fshopify%2FProductVariant%2F9',
  locale: 'en', country: 'US', status: 'waiting', createdAt: 100, expiresAt: 200,
}

function metaobject(record: RestockRecord) {
  return { id: `gid://shopify/Metaobject/${record.id}`, handle: `record-${record.id}`, fields: toShopifyRestockFields(record) }
}

describe('Shopify restock record store', () => {
  it('upserts and gets a private record through its deterministic handle', async () => {
    const request = vi.fn(async (query: string, variables?: Record<string, unknown>) => {
      if (query === RESTOCK_METAOBJECT_PUT_MUTATION) {
        expect((variables?.handle as { type: string }).type).toBe('$app:restock_record')
        expect((variables?.metaobject as { fields: unknown }).fields).toEqual(toShopifyRestockFields(subscription))
        return { metaobjectUpsert: { metaobject: { id: 'gid://shopify/Metaobject/1' }, userErrors: [] } }
      }
      expect(query).toBe(RESTOCK_METAOBJECT_GET_QUERY)
      expect((variables?.handle as { type: string }).type).toBe('$app:restock_record')
      return { metaobjectByHandle: metaobject(subscription) }
    })
    const store = createRestockStore({ request } as ShopifyAdminClient)

    await store.put(subscription)
    await expect(store.get(subscription.id)).resolves.toEqual(subscription)
    expect((request.mock.calls[0]![1]!.handle as { handle: string }).handle).toBe((request.mock.calls[1]![1]!.handle as { handle: string }).handle)
  })

  it('escapes filter values, paginates, and applies every filter locally', async () => {
    const wrongCustomer = { ...subscription, id: 'subscription-2', customerId: 'gid://shopify/Customer/8' }
    const request = vi.fn(async (_query: string, variables?: Record<string, unknown>) => {
      expect(_query).toBe(RESTOCK_METAOBJECT_LIST_QUERY)
      expect(variables?.query).toContain('fields.kind:"subscription"')
      expect(variables?.query).toContain(String.raw`fields.customer_id:"gid://shopify/Customer/7\" OR status:*"`)
      if (!variables?.after) return { metaobjects: { nodes: [metaobject(wrongCustomer)], pageInfo: { hasNextPage: true, endCursor: 'page-1' } } }
      return { metaobjects: { nodes: [metaobject(subscription)], pageInfo: { hasNextPage: false, endCursor: null } } }
    })
    const store = createRestockStore({ request } as ShopifyAdminClient)

    await expect(store.list({ kind: 'subscription', customerId: 'gid://shopify/Customer/7" OR status:*' })).resolves.toEqual([])
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('fails instead of returning a partial list when pagination never terminates', async () => {
    let cursor = 0
    const request = vi.fn(async () => ({
      metaobjects: { nodes: [], pageInfo: { hasNextPage: true, endCursor: `page-${++cursor}` } },
    }))
    const store = createRestockStore({ request } as ShopifyAdminClient)

    await expect(store.list({ kind: 'event', status: 'pending' })).rejects.toThrow(/pagination limit/i)
    expect(request).toHaveBeenCalledTimes(50)
  })

  it('rejects a write Shopify did not confirm', async () => {
    const store = createRestockStore({ request: vi.fn().mockResolvedValue({ metaobjectUpsert: { metaobject: null, userErrors: [{ message: 'Invalid value' }] } }) } as ShopifyAdminClient)
    await expect(store.put(subscription)).rejects.toThrow(/save restock record/i)
  })
})

const adminVariant = {
  id: subscription.variantId,
  title: 'Black / M',
  image: { url: 'https://cdn.shopify.com/admin-gloves.jpg' },
  inventoryItem: { id: subscription.inventoryItemId, tracked: true },
  product: { id: subscription.productId, title: 'Winter Gloves', handle: 'winter-gloves' },
}
const storefrontVariant = {
  id: subscription.variantId,
  title: 'ブラック / M',
  availableForSale: true,
  currentlyNotInStock: true,
  quantityAvailable: 0,
  image: { url: 'https://cdn.shopify.com/ja-gloves.jpg' },
  product: { id: subscription.productId, title: '冬用グローブ', handle: 'winter-gloves' },
}

describe('Shopify restock catalog gateway', () => {
  it('uses market visibility and physical quantity so backorders stay out of stock', async () => {
    const admin = { request: vi.fn(async (query: string) => {
      expect(query).toBe(RESTOCK_ADMIN_VARIANT_QUERY)
      return { productVariant: adminVariant }
    }) } as unknown as ShopifyAdminClient
    const storefront = { query: vi.fn(async (query: string, variables?: Record<string, unknown>) => {
      expect(query).toBe(RESTOCK_STOREFRONT_VARIANT_QUERY)
      expect(variables).toEqual({ id: subscription.variantId, country: 'JP', language: 'JA' })
      return { node: storefrontVariant }
    }) } as unknown as StorefrontGraphqlClient

    const variant = await createRestockGateway(admin, storefront, 'https://www.ozero.com/').variant(subscription.variantId, 'jp', 'ja')

    expect(variant).toEqual({
      variantId: subscription.variantId, productId: subscription.productId, inventoryItemId: subscription.inventoryItemId,
      title: '冬用グローブ', variantTitle: 'ブラック / M', image: 'https://cdn.shopify.com/ja-gloves.jpg',
      productUrl: 'https://www.ozero.com/ja/product/winter-gloves?variant=gid%3A%2F%2Fshopify%2FProductVariant%2F9',
      available: true, inStock: false, tracked: true,
    })
  })

  it('returns null for both a market-hidden and a deleted variant', async () => {
    const admin = { request: vi.fn()
      .mockResolvedValueOnce({ productVariant: adminVariant })
      .mockResolvedValueOnce({ productVariant: null }) } as unknown as ShopifyAdminClient
    const storefront = { query: vi.fn().mockResolvedValue({ node: null }) } as unknown as StorefrontGraphqlClient
    const gateway = createRestockGateway(admin, storefront, 'https://www.ozero.com')

    await expect(gateway.variant(subscription.variantId, 'US', 'en')).resolves.toBeNull()
    await expect(gateway.variant(subscription.variantId, 'US', 'en')).resolves.toBeNull()
    expect(storefront.query).toHaveBeenCalledTimes(1)
  })

  it('lets the service subscribe to a visible sold-out variant', async () => {
    const admin = { request: vi.fn().mockResolvedValue({ productVariant: adminVariant }) } as unknown as ShopifyAdminClient
    const storefront = { query: vi.fn().mockResolvedValue({
      node: { ...storefrontVariant, availableForSale: false, currentlyNotInStock: false },
    }) } as unknown as StorefrontGraphqlClient
    const records = new Map<string, RestockRecord>()
    const store: RestockStore = {
      async get<T extends RestockRecord>(id: string) { return (records.get(id) as T | undefined) ?? null },
      async put(record) { records.set(record.id, record) },
      async list<T extends RestockRecord>() { return [...records.values()] as T[] },
    }
    const service = createRestockService({
      store,
      gateway: createRestockGateway(admin, storefront, 'https://www.ozero.com'),
      mail: { send: vi.fn() },
      sendingEnabled: false,
      siteUrl: 'https://www.ozero.com',
      now: () => 100,
      newId: () => 'generation-1',
    })

    await expect(service.subscribe(subscription.customerId, {
      variantId: subscription.variantId,
      country: 'US',
      locale: 'en',
    })).resolves.toMatchObject({ status: 'waiting', variantId: subscription.variantId })
  })

  it('reads the current account email without changing marketing consent', async () => {
    const admin = { request: vi.fn().mockResolvedValue({ customer: { id: subscription.customerId, defaultEmailAddress: { emailAddress: 'Member@Example.com' } } }) } as unknown as ShopifyAdminClient
    const storefront = { query: vi.fn() } as unknown as StorefrontGraphqlClient

    await expect(createRestockGateway(admin, storefront, 'https://www.ozero.com').customerEmail(subscription.customerId)).resolves.toBe('Member@Example.com')
    expect(admin.request.mock.calls[0]![0]).toMatch(/query RestockCustomerEmail/)
  })

  it('rejects malformed upstream catalog data', async () => {
    const admin = { request: vi.fn().mockResolvedValue({ productVariant: { ...adminVariant, inventoryItem: null } }) } as unknown as ShopifyAdminClient
    const storefront = { query: vi.fn() } as unknown as StorefrontGraphqlClient

    await expect(createRestockGateway(admin, storefront, 'https://www.ozero.com').variant(subscription.variantId, 'US', 'en')).rejects.toThrow(/invalid Shopify variant/i)
    expect(storefront.query).not.toHaveBeenCalled()
  })
})
