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
import { mapShopifySpecData, mapShopifyCollectionCount, shopifyFilterOptionName, type ShopifyFilter } from '~~/services/adapters/shopify-spec.adapter'
import type { SpecData } from '~~/types/spec'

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

export interface ShopifyCatalogCollectionProductsResult {
  collection: ShopifyCatalogProductsResult | null
}

export interface ShopifyCatalogCollectionResult extends ShopifyCatalogProductsResult {
  spec: SpecData
  totalCount: number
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
      filters?: ShopifyFilter[] | null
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
} | ShopifyCatalogProductsResult | ShopifyCatalogCollectionResult | ShopifyCatalogCollectionsResult | ShopifyCatalogSearchResult | ShopifyCatalogCollectionProductsResult> {
  const built = buildShopifyCatalogQuery(request)

  if (request.operation === 'product') {
    const payload = await client.query<ShopifyCatalogProductPayload>(built.query, built.variables)
    if (!payload.product) return { product: null }
    const loadVariants = async (product: ShopifyProduct, context: ShopifyCatalogRequest) => {
      const variants = [...(product.variants?.nodes ?? [])]
      let next = product.variants?.pageInfo
      const cursors = new Set<string>()
      while (next?.hasNextPage) {
        if (!next.endCursor || cursors.has(next.endCursor) || cursors.size >= 8) throw new Error('Product options could not be fully loaded')
        cursors.add(next.endCursor)
        const pageQuery = buildShopifyCatalogQuery({ ...context, after: next.endCursor })
        const page = await client.query<ShopifyCatalogProductPayload>(pageQuery.query, pageQuery.variables)
        if (!page.product || page.product.id !== product.id || !page.product.variants?.pageInfo) throw new Error('Product options changed during loading')
        variants.push(...(page.product.variants.nodes ?? []))
        next = page.product.variants.pageInfo
      }
      return { ...product, variants: { nodes: variants } }
    }
    const product = await loadVariants(payload.product, request)
    let source = product
    if (request.language && request.language !== 'EN') {
      // Translation is presentation only. The baseline MUST keep this market's country.
      const sourceRequest = { ...request, language: 'EN', after: undefined }
      const sourceQuery = buildShopifyCatalogQuery(sourceRequest)
      const baseline = await client.query<ShopifyCatalogProductPayload>(sourceQuery.query, sourceQuery.variables)
      if (!baseline.product || baseline.product.id !== product.id) throw new Error('Product option identity is unavailable')
      source = await loadVariants(baseline.product, sourceRequest)
    }
    return { product: mapShopifyProductDetail(product, source) }
  }

  if (request.operation === 'best-sellers' || request.operation === 'collection-products') {
    const payload = await client.query<ShopifyCatalogCollectionPayload>(built.query, built.variables)
    const products = payload.collection?.products
    return {
      collection: products ? {
        products: (products.nodes ?? []).map(mapShopifyProductCard),
        pageInfo: pageInfo(products.pageInfo),
      } : null,
    }
  }

  if (request.operation === 'collection') {
    const payload = await client.query<ShopifyCatalogCollectionPayload>(built.query, built.variables)
    const collection = payload.collection
    const filters = collection?.products?.filters ?? []
    const available = request.filters?.find(filter => 'available' in filter)
    const count = mapShopifyCollectionCount(filters, available && 'available' in available ? available.available : undefined)
    const nodes = collection?.products?.nodes ?? []
    // Never present a page length as a collection total when there are more pages.
    if (count == null && (request.after || collection?.products?.pageInfo?.hasNextPage)) {
      throw new Error('Shopify availability filter is required for collection counts')
    }
    for (const filter of request.filters ?? []) {
      if ('variantOption' in filter && nodes.length && !filters.some(value => shopifyFilterOptionName(value) === filter.variantOption.name)) {
        throw new Error('Shopify collection option filter is not configured')
      }
    }
    return {
      spec: mapShopifySpecData(filters),
      totalCount: count ?? nodes.length,
      collection: {
        handle: String(collection?.handle ?? request.handle ?? ''),
        title: String(collection?.title ?? ''),
        description: String(collection?.description ?? ''),
        image: String(collection?.image?.url ?? ''),
      },
      products: nodes.map(mapShopifyProductCard),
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
