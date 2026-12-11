import { resolveStorefrontContext } from '~~/config/storefront-markets'
import type { ShopifyCollectionSummary } from '~~/services/adapters/shopify-collection.adapter'
import type { ProductCard, ProductDetail } from '~~/types/product'
import type { ShopifyCatalogCollectionProductsResult, ShopifyCatalogProductsResult, ShopifyCatalogSearchResult, ShopifyPageInfo } from '~~/services/shopify/catalog'
import type { PredictiveSearchResult, SearchDiscovery } from '~~/types/search'
import type { SpecData } from '~~/types/spec'
import type { ShopifyCollectionFilter } from '~~/services/adapters/shopify-spec.adapter'
import type { ShopifyCollectionSortKey } from '~~/server/utils/shopify/catalog'

export interface ShopifyProductResponse {
  product: ProductDetail | null
}

export interface ShopifyCatalogContext {
  country?: string
  language?: string
}

export type ShopifyProductListResponse = ShopifyCatalogProductsResult

export type ShopifyRankingSource = 'collection' | 'products'

type ShopifyBestSellersOptions = Pick<ShopifyProductListOptions, 'first'> & (
  { source?: undefined, after?: never } | { source: ShopifyRankingSource, after?: string }
)

export interface ShopifyCollectionResponse extends ShopifyCatalogProductsResult {
  spec: SpecData
  totalCount: number
  collection: {
    handle: string
    title: string
    description: string
    image: string
  }
}

export interface ShopifyCollectionsResponse {
  collections: ShopifyCollectionSummary[]
  pageInfo: ShopifyPageInfo
}

export type ShopifySearchResponse = ShopifyCatalogSearchResult

export interface ShopifyProductListOptions {
  first?: number
  after?: string
  query?: string
  sortKey?: 'RELEVANCE' | 'BEST_SELLING' | 'CREATED_AT' | 'PRICE' | 'TITLE'
  reverse?: boolean
}

export function toShopifyLanguageCode(value: string): string {
  const normalized = value.trim().replace('_', '-')
  const match = normalized.match(/^([a-z]{2,3})(?:-([a-z]{2}))?$/i)
  if (!match) return 'EN'

  const language = match[1]!.toUpperCase()
  const region = match[2]?.toUpperCase()
  if (language === 'ZH' && region) return `ZH_${region}`
  return language
}

export async function getShopifyProductByHandle(
  handle: string,
  context: ShopifyCatalogContext = {},
): Promise<ShopifyProductResponse> {
  return $fetch<ShopifyProductResponse>('/api/shopify/catalog', {
    method: 'GET',
    query: {
      operation: 'product',
      handle,
      ...contextQuery(context),
    },
  })
}

export interface ShopifyCollectionListOptions extends Omit<ShopifyProductListOptions, 'query' | 'sortKey'> {
  filters?: ShopifyCollectionFilter[]
  sortKey?: ShopifyCollectionSortKey
}

export function getShopifyProductById(productId: string, context: ShopifyCatalogContext = {}): Promise<ShopifyProductResponse> {
  return $fetch<ShopifyProductResponse>('/api/shopify/catalog', {
    method: 'GET', query: { operation: 'product', productId, ...contextQuery(context) },
  })
}

export async function getShopifyProductRecommendations(
  productId: string,
  context: ShopifyCatalogContext = {},
): Promise<ProductCard[]> {
  const response = await $fetch<{ products: ProductCard[] }>('/api/shopify/recommendations', {
    method: 'GET',
    query: {
      productId,
      ...contextQuery(context),
    },
  })
  return response.products
}

export function contextQuery(context: ShopifyCatalogContext) {
  const market = resolveStorefrontContext(context)
  return { country: market.countryCode, language: market.shopifyLanguage }
}

export async function getShopifyProducts(
  options: ShopifyProductListOptions = {},
  context: ShopifyCatalogContext = {},
): Promise<ShopifyProductListResponse> {
  return $fetch<ShopifyProductListResponse>('/api/shopify/catalog', {
    method: 'GET',
    query: {
      operation: 'products',
      first: options.first ?? 12,
      ...(options.after ? { after: options.after } : {}),
      ...(options.query ? { query: options.query } : {}),
      ...(options.sortKey ? { sortKey: options.sortKey } : {}),
      ...(options.reverse ? { reverse: 'true' } : {}),
      ...contextQuery(context),
    },
  })
}

export async function getShopifyBestSellers(
  { first = 12, after, source }: ShopifyBestSellersOptions = {},
  context: ShopifyCatalogContext = {},
): Promise<ShopifyProductListResponse & { source: ShopifyRankingSource }> {
  if (source !== 'products') {
    const result = await $fetch<ShopifyCatalogCollectionProductsResult>('/api/shopify/catalog', {
      method: 'GET',
      query: {
        operation: 'best-sellers',
        first,
        ...(after ? { after } : {}),
        ...contextQuery(context),
      },
    }).catch((error: unknown) => {
      if (source === 'collection') throw error
      return null
    })
    if (result?.collection && (after || result.collection.products.length)) {
      return { ...result.collection, source: 'collection' }
    }
    if (source === 'collection') throw new Error('Shopify Best Sellers collection is unavailable')
  }

  const result = await getShopifyProducts({ first, ...(after ? { after } : {}), sortKey: 'BEST_SELLING' }, context)
  return { ...result, source: 'products' }
}

export async function getShopifyCollectionProducts(
  handle: string,
  { first = 12, after }: Pick<ShopifyProductListOptions, 'first' | 'after'> = {},
  context: ShopifyCatalogContext = {},
): Promise<ShopifyProductListResponse | null> {
  const result = await $fetch<ShopifyCatalogCollectionProductsResult>('/api/shopify/catalog', {
    method: 'GET',
    query: {
      operation: 'collection-products',
      handle,
      first,
      ...(after ? { after } : {}),
      ...contextQuery(context),
    },
  })
  return result.collection
}

export async function getShopifyCollectionByHandle(
  handle: string,
  options: ShopifyCollectionListOptions = {},
  context: ShopifyCatalogContext = {},
): Promise<ShopifyCollectionResponse> {
  return $fetch<ShopifyCollectionResponse>('/api/shopify/catalog', {
    method: 'GET',
    query: {
      operation: 'collection',
      handle,
      first: options.first ?? 12,
      ...(options.after ? { after: options.after } : {}),
      ...(options.filters?.length ? { filters: JSON.stringify(options.filters) } : {}),
      ...(options.sortKey ? { sortKey: options.sortKey } : {}),
      ...(options.reverse ? { reverse: 'true' } : {}),
      ...contextQuery(context),
    },
  })
}

export async function getShopifyCollections(
  options: Pick<ShopifyProductListOptions, 'first' | 'after'> = {},
  context: ShopifyCatalogContext = {},
): Promise<ShopifyCollectionsResponse> {
  return $fetch<ShopifyCollectionsResponse>('/api/shopify/catalog', {
    method: 'GET',
    query: {
      operation: 'collections',
      first: options.first ?? 50,
      ...(options.after ? { after: options.after } : {}),
      ...contextQuery(context),
    },
  })
}

export async function searchShopifyProducts(
  keyword: string,
  options: Pick<ShopifyProductListOptions, 'first' | 'after'> = {},
  context: ShopifyCatalogContext = {},
): Promise<ShopifySearchResponse> {
  return $fetch<ShopifySearchResponse>('/api/shopify/catalog', {
    method: 'GET',
    query: {
      operation: 'search',
      query: keyword,
      first: options.first ?? 12,
      ...(options.after ? { after: options.after } : {}),
      ...contextQuery(context),
    },
  })
}

export async function getShopifySearchDiscovery(
  context: ShopifyCatalogContext = {},
): Promise<SearchDiscovery> {
  const [result, terms] = await Promise.all([
    getShopifyProducts({ first: 8, sortKey: 'BEST_SELLING' }, context),
    $fetch<Pick<SearchDiscovery, 'words'>>('/api/shopify/search-terms', { method: 'GET', query: contextQuery(context) }),
  ])
  return { words: terms.words, products: result.products as ProductCard[] }
}

export interface ShopifyPredictiveSearchOptions {
  limit?: number
  signal?: AbortSignal
}

export async function getShopifyPredictiveSearch(
  query: string,
  options: ShopifyPredictiveSearchOptions = {},
  context: ShopifyCatalogContext = {},
): Promise<PredictiveSearchResult> {
  return $fetch<PredictiveSearchResult>('/api/shopify/predictive-search', {
    method: 'GET',
    query: {
      q: query,
      ...(options.limit ? { limit: options.limit } : {}),
      ...contextQuery(context),
    },
    ...(options.signal ? { signal: options.signal } : {}),
  })
}
