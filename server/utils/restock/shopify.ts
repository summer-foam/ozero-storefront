import { createHash } from 'node:crypto'
import {
  mapShopifyRestockRecord,
  toShopifyRestockFields,
  type ShopifyRestockMetaobject,
} from '~~/services/adapters/restock.adapter'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { ShopifyAdminClient } from '../shopify/admin'
import type {
  RestockFilter,
  RestockGateway,
  RestockRecord,
  RestockStore,
  RestockVariant,
} from './contracts'

export const RESTOCK_METAOBJECT_TYPE = '$app:restock_record'
const PAGE_SIZE = 100
const MAX_PAGES = 50

const RESTOCK_METAOBJECT_FIELDS = 'id handle fields { key value }'
export const RESTOCK_METAOBJECT_GET_QUERY = `query RestockRecordGet($handle: MetaobjectHandleInput!) {
  metaobjectByHandle(handle: $handle) { ${RESTOCK_METAOBJECT_FIELDS} }
}`
export const RESTOCK_METAOBJECT_LIST_QUERY = `query RestockRecords($type: String!, $query: String!, $first: Int!, $after: String) {
  metaobjects(type: $type, query: $query, first: $first, after: $after) {
    nodes { ${RESTOCK_METAOBJECT_FIELDS} }
    pageInfo { hasNextPage endCursor }
  }
}`
export const RESTOCK_METAOBJECT_PUT_MUTATION = `mutation RestockRecordPut($handle: MetaobjectHandleInput!, $metaobject: MetaobjectUpsertInput!) {
  metaobjectUpsert(handle: $handle, metaobject: $metaobject) {
    metaobject { id }
    userErrors { field message code }
  }
}`

export const RESTOCK_ADMIN_VARIANT_QUERY = `query RestockAdminVariant($id: ID!) {
  productVariant(id: $id) {
    id title
    inventoryItem { id tracked }
    product { id title handle }
  }
}`
export const RESTOCK_STOREFRONT_VARIANT_QUERY = `query RestockStorefrontVariant($id: ID!, $country: CountryCode!, $language: LanguageCode!) @inContext(country: $country, language: $language) {
  node(id: $id) {
    ... on ProductVariant {
      id title availableForSale currentlyNotInStock quantityAvailable image { url }
      product { id title handle }
    }
  }
}`
export const RESTOCK_CUSTOMER_EMAIL_QUERY = `query RestockCustomerEmail($id: ID!) {
  customer(id: $id) { id defaultEmailAddress { emailAddress } }
}`

export class RestockShopifyError extends Error {
  constructor(message = 'Shopify restock storage is temporarily unavailable.') {
    super(message)
    this.name = 'RestockShopifyError'
  }
}

function recordHandle(id: string): string {
  if (!id || id.length > 1_000) throw new RestockShopifyError('Invalid restock record ID.')
  return `r-${createHash('sha256').update(id, 'utf8').digest('hex')}`
}

function metaobjectHandle(id: string) {
  return { type: RESTOCK_METAOBJECT_TYPE, handle: recordHandle(id) }
}

const FILTER_FIELDS: Record<keyof RestockFilter, string> = {
  kind: 'kind',
  customerId: 'customer_id',
  variantId: 'variant_id',
  inventoryItemId: 'inventory_item_id',
  productId: 'product_id',
  status: 'status',
  providerId: 'provider_id',
}

function filterQuery(filter: RestockFilter): string {
  return Object.entries(filter).map(([key, value]) => {
    const field = FILTER_FIELDS[key as keyof RestockFilter]
    if (!field || typeof value !== 'string' || !value || value.length > 1_000) {
      throw new RestockShopifyError('Invalid restock record filter.')
    }
    return `fields.${field}:${JSON.stringify(value)}`
  }).join(' AND ')
}

function matchesFilter(record: RestockRecord, filter: RestockFilter): boolean {
  const values = record as unknown as Record<string, unknown>
  return Object.entries(filter).every(([key, value]) => key in values && values[key] === value)
}

interface MetaobjectPage {
  nodes: ShopifyRestockMetaobject[]
  pageInfo: { hasNextPage: boolean; endCursor?: string | null }
}

function readPage(value: unknown): MetaobjectPage {
  if (!value || typeof value !== 'object') throw new RestockShopifyError()
  const page = value as Partial<MetaobjectPage>
  if (!Array.isArray(page.nodes) || page.nodes.length > PAGE_SIZE || !page.pageInfo || typeof page.pageInfo.hasNextPage !== 'boolean') {
    throw new RestockShopifyError()
  }
  return page as MetaobjectPage
}

export function createRestockStore(admin: ShopifyAdminClient): RestockStore {
  return {
    async get<T extends RestockRecord>(id: string): Promise<T | null> {
      const data = await admin.request<{ metaobjectByHandle: ShopifyRestockMetaobject | null }>(
        RESTOCK_METAOBJECT_GET_QUERY,
        { handle: metaobjectHandle(id) },
      )
      if (data.metaobjectByHandle === null) return null
      if (!data.metaobjectByHandle) throw new RestockShopifyError()
      const record = mapShopifyRestockRecord(data.metaobjectByHandle)
      if (record.id !== id) throw new RestockShopifyError('Shopify returned the wrong restock record.')
      return record as T
    },

    async put(record: RestockRecord): Promise<void> {
      const data = await admin.request<{
        metaobjectUpsert?: { metaobject?: { id: string } | null; userErrors?: unknown[] }
      }>(RESTOCK_METAOBJECT_PUT_MUTATION, {
        handle: metaobjectHandle(record.id),
        metaobject: { fields: toShopifyRestockFields(record) },
      })
      if (!data.metaobjectUpsert?.metaobject?.id || !Array.isArray(data.metaobjectUpsert.userErrors) || data.metaobjectUpsert.userErrors.length) {
        throw new RestockShopifyError('Shopify failed to save restock record.')
      }
    },

    async list<T extends RestockRecord>(filter: RestockFilter): Promise<T[]> {
      const records: RestockRecord[] = []
      let after: string | null = null
      for (let pageNumber = 0; pageNumber < MAX_PAGES; pageNumber++) {
        const data: { metaobjects?: unknown } = await admin.request(RESTOCK_METAOBJECT_LIST_QUERY, {
          type: RESTOCK_METAOBJECT_TYPE,
          query: filterQuery(filter),
          first: PAGE_SIZE,
          after,
        })
        const page = readPage(data.metaobjects)
        records.push(...page.nodes.map(mapShopifyRestockRecord).filter(record => matchesFilter(record, filter)))
        if (!page.pageInfo.hasNextPage) return records as T[]
        const cursor = page.pageInfo.endCursor
        if (!cursor || cursor === after) throw new RestockShopifyError('Shopify restock pagination did not advance.')
        after = cursor
      }
      throw new RestockShopifyError('Shopify restock pagination limit exceeded.')
    },
  }
}

interface AdminVariant {
  id: string
  title: string
  inventoryItem: { id: string; tracked: boolean }
  product: { id: string; title: string; handle: string }
}

interface StorefrontVariant {
  id: string
  title: string
  availableForSale: boolean
  currentlyNotInStock: boolean
  quantityAvailable: number
  image: { url: string } | null
  product: { id: string; title: string; handle: string }
}

function validGid(value: unknown, type: string): value is string {
  return typeof value === 'string' && new RegExp(`^gid://shopify/${type}/\\d+$`).test(value)
}

function validImage(value: unknown): value is { url: string } | null {
  return value === null || (Boolean(value) && typeof value === 'object' && typeof (value as { url?: unknown }).url === 'string')
}

function readAdminVariant(value: unknown, requestedId: string): AdminVariant | null {
  if (value === null) return null
  if (!value || typeof value !== 'object') throw new RestockShopifyError('Shopify returned an invalid Shopify variant.')
  const variant = value as Partial<AdminVariant>
  if (variant.id !== requestedId || typeof variant.title !== 'string'
    || !variant.inventoryItem || !validGid(variant.inventoryItem.id, 'InventoryItem') || typeof variant.inventoryItem.tracked !== 'boolean'
    || !variant.product || !validGid(variant.product.id, 'Product') || typeof variant.product.title !== 'string' || !variant.product.handle) {
    throw new RestockShopifyError('Shopify returned an invalid Shopify variant.')
  }
  return variant as AdminVariant
}

function readStorefrontVariant(value: unknown, adminVariant: AdminVariant): StorefrontVariant | null {
  if (value === null) return null
  if (!value || typeof value !== 'object') throw new RestockShopifyError('Shopify returned an invalid Shopify variant.')
  const variant = value as Partial<StorefrontVariant>
  if (variant.id !== adminVariant.id || typeof variant.title !== 'string' || typeof variant.availableForSale !== 'boolean'
    || typeof variant.currentlyNotInStock !== 'boolean'
    || !Number.isInteger(variant.quantityAvailable) || !validImage(variant.image)
    || !variant.product || variant.product.id !== adminVariant.product.id || typeof variant.product.title !== 'string' || !variant.product.handle) {
    throw new RestockShopifyError('Shopify returned an invalid Shopify variant.')
  }
  return variant as StorefrontVariant
}

function productUrl(siteUrl: string, locale: string, handle: string, variantId: string): string {
  let base: URL
  try {
    base = new URL(siteUrl)
  } catch {
    throw new RestockShopifyError('Invalid storefront site URL.')
  }
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) {
    throw new RestockShopifyError('Invalid storefront site URL.')
  }
  const prefix = locale === 'en' ? '' : `/${locale}`
  const url = new URL(`${prefix}/product/${encodeURIComponent(handle)}`, base.origin)
  url.searchParams.set('variant', variantId)
  return url.toString()
}

function context(country: string, locale: string) {
  const normalizedCountry = country.trim().toUpperCase()
  const normalizedLocale = locale.trim().toLowerCase()
  if (!/^[A-Z]{2}$/.test(normalizedCountry) || !['en', 'ja', 'ko'].includes(normalizedLocale)) {
    throw new RestockShopifyError('Invalid storefront market context.')
  }
  return { country: normalizedCountry, locale: normalizedLocale, language: normalizedLocale.toUpperCase() }
}

export function createRestockGateway(
  admin: ShopifyAdminClient,
  storefront: StorefrontGraphqlClient,
  siteUrl: string,
): RestockGateway {
  return {
    async variant(variantId: string, country: string, locale: string): Promise<RestockVariant | null> {
      if (!validGid(variantId, 'ProductVariant')) return null
      const market = context(country, locale)
      const adminData = await admin.request<{ productVariant?: unknown }>(RESTOCK_ADMIN_VARIANT_QUERY, { id: variantId })
      const adminVariant = readAdminVariant(adminData.productVariant, variantId)
      if (!adminVariant) return null
      const storefrontData = await storefront.query<{ node?: unknown }>(RESTOCK_STOREFRONT_VARIANT_QUERY, {
        id: variantId,
        country: market.country,
        language: market.language,
      })
      const visible = readStorefrontVariant(storefrontData.node, adminVariant)
      if (!visible) return null
      return {
        variantId,
        productId: adminVariant.product.id,
        inventoryItemId: adminVariant.inventoryItem.id,
        title: visible.product.title,
        variantTitle: visible.title,
        image: visible.image?.url ?? '',
        productUrl: productUrl(siteUrl, market.locale, visible.product.handle, variantId),
        available: visible.availableForSale,
        inStock: adminVariant.inventoryItem.tracked && visible.availableForSale && !visible.currentlyNotInStock && visible.quantityAvailable > 0,
        tracked: adminVariant.inventoryItem.tracked,
      }
    },

    async customerEmail(customerId: string): Promise<string | null> {
      if (!validGid(customerId, 'Customer')) return null
      const data = await admin.request<{ customer?: { id?: unknown; defaultEmailAddress?: { emailAddress?: unknown } | null } | null }>(
        RESTOCK_CUSTOMER_EMAIL_QUERY,
        { id: customerId },
      )
      if (data.customer === null) return null
      if (!data.customer || data.customer.id !== customerId) throw new RestockShopifyError('Shopify returned an invalid customer account.')
      const email = data.customer.defaultEmailAddress?.emailAddress
      return typeof email === 'string' && email.trim() ? email : null
    },
  }
}
