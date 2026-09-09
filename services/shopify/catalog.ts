import {
  mapShopifyProductCard,
  mapShopifyProductDetail,
  type ShopifyProduct,
} from '~~/services/adapters/shopify-product.adapter'
import type { ShopifyCollectionSummary } from '~~/services/adapters/shopify-collection.adapter'
import {
  buildShopifyCatalogQuery,
  type ShopifyCatalogRequest,
} from '~~/server/utils/shopify/catalog'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'

export interface ShopifyPageInfo {
  hasNextPage: boolean
  hasPreviousPage: boolean
  startCursor?: string | null
  endCursor?: string | null
}

export interface ShopifyCatalogProductsResult {
  products: ReturnType<typeof mapShopifyProductCard>[]
  pageInfo: ShopifyPageInfo
}

export interface ShopifyCatalogCollectionResult extends ShopifyCatalogProductsResult {
  collection: {
    handle: string
    title: string
    description: string
    image: string
  }
}

export interface ShopifyCatalogCollectionsResult {
  collections: ShopifyCollectionSummary[]
  pageInfo: ShopifyPageInfo
}

export interface ShopifyCatalogSearchResult extends ShopifyCatalogProductsResult {
  totalCount: number
}

interface ShopifyCatalogProductPayload {
  product?: ShopifyProduct | null
}

interface ShopifyCatalogProductsPayload {
  products?: {
    nodes?: ShopifyProduct[] | null
    pageInfo?: ShopifyPageInfo | null
  } | null
}

interface ShopifyCatalogCollectionPayload {
  collection?: {
    handle?: string | null
    title?: string | null
    description?: string | null
    image?: { url?: string | null } | null
    products?: {
      nodes?: ShopifyProduct[] | null
      pageInfo?: ShopifyPageInfo | null
    } | null
  } | null
}

interface ShopifyCatalogCollectionsPayload {
  collections?: {
    nodes?: ShopifyCollectionSummary[] | null
    pageInfo?: ShopifyPageInfo | null
  } | null
}

interface ShopifyCatalogSearchPayload {
  search?: {
    totalCount: number
    nodes?: ShopifyProduct[] | null
    pageInfo?: ShopifyPageInfo | null
  } | null
}

const EMPTY_PAGE_INFO: ShopifyPageInfo = {
  hasNextPage: false,
  hasPreviousPage: false,
}

function pageInfo(value?: ShopifyPageInfo | null): ShopifyPageInfo {
  return value ?? EMPTY_PAGE_INFO
}

export async function fetchShopifyCatalog(
  request: ShopifyCatalogRequest,
  client: StorefrontGraphqlClient,
): Promise<{
  product: ReturnType<typeof mapShopifyProductDetail> | null
} | ShopifyCatalogProductsResult | ShopifyCatalogCollectionResult | ShopifyCatalogCollectionsResult | ShopifyCatalogSearchResult> {
  const built = buildShopifyCatalogQuery(request)

  if (request.operation === 'product') {
    const payload = await client.query<ShopifyCatalogProductPayload>(built.query, built.variables)
    return { product: payload.product ? mapShopifyProductDetail(payload.product) : null }
  }

  if (request.operation === 'collection') {
    const payload = await client.query<ShopifyCatalogCollectionPayload>(built.query, built.variables)
    const collection = payload.collection
    return {
      collection: {
        handle: String(collection?.handle ?? request.handle ?? ''),
        title: String(collection?.title ?? ''),
        description: String(collection?.description ?? ''),
        image: String(collection?.image?.url ?? ''),
      },
      products: (collection?.products?.nodes ?? []).map(mapShopifyProductCard),
      pageInfo: pageInfo(collection?.products?.pageInfo),
    }
  }

  if (request.operation === 'collections') {
    const payload = await client.query<ShopifyCatalogCollectionsPayload>(built.query, built.variables)
    return {
      collections: payload.collections?.nodes ?? [],
      pageInfo: pageInfo(payload.collections?.pageInfo),
    }
  }

  if (request.operation === 'search') {
    const payload = await client.query<ShopifyCatalogSearchPayload>(built.query, built.variables)
    if (!payload.search || !Number.isInteger(payload.search.totalCount) || payload.search.totalCount < 0) {
      throw new Error('Invalid Shopify search response')
    }
    return {
      totalCount: payload.search.totalCount,
      products: (payload.search?.nodes ?? []).map(mapShopifyProductCard),
      pageInfo: pageInfo(payload.search?.pageInfo),
    }
  }

  const payload = await client.query<ShopifyCatalogProductsPayload>(built.query, built.variables)
  return {
    products: (payload.products?.nodes ?? []).map(mapShopifyProductCard),
    pageInfo: pageInfo(payload.products?.pageInfo),
  }
}
