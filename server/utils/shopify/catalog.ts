import { resolveStorefrontContext, type StorefrontContextOptions } from '~~/config/storefront-markets'
import type { ShopifyCollectionFilter } from '~~/services/adapters/shopify-spec.adapter'

export type ShopifyCatalogOperation = 'product' | 'products' | 'collection' | 'collections' | 'best-sellers' | 'collection-products' | 'search'
export type ShopifyCollectionSortKey = 'BEST_SELLING' | 'CREATED' | 'ID' | 'PRICE' | 'TITLE' | 'MANUAL' | 'COLLECTION_DEFAULT'

export type ShopifyProductSortKey =
  | 'BEST_SELLING'
  | 'CREATED_AT'
  | 'ID'
  | 'PRICE'
  | 'RELEVANCE'
  | 'TITLE'
  | 'UPDATED_AT'

export interface ShopifyCatalogRequest {
  operation: ShopifyCatalogOperation
  handle?: string
  productId?: string
  query?: string
  first: number
  after?: string
  sortKey?: ShopifyProductSortKey | ShopifyCollectionSortKey
  filters?: ShopifyCollectionFilter[]
  reverse: boolean
  country?: string
  language?: string
}

export interface ShopifyCatalogQuery {
  query: string
  variables: Record<string, unknown>
}

export class ShopifyCatalogInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ShopifyCatalogInputError'
  }
}

const BEST_SELLERS_COLLECTION_HANDLE = 'best-sellers'
const OPERATIONS = new Set<ShopifyCatalogOperation>(['product', 'products', 'collection', 'collections', 'best-sellers', 'collection-products', 'search'])
const SORT_KEYS = new Set<ShopifyProductSortKey>([
  'BEST_SELLING',
  'CREATED_AT',
  'ID',
  'PRICE',
  'RELEVANCE',
  'TITLE',
  'UPDATED_AT',
])

function firstQueryValue(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value
}

function stringQueryValue(value: unknown): string {
  return String(firstQueryValue(value) ?? '').trim()
}

function parseHandle(value: unknown, operation: ShopifyCatalogOperation): string | undefined {
  const handle = stringQueryValue(value)
  if (operation === 'products' || operation === 'collections' || operation === 'search') {
    if (handle) throw new ShopifyCatalogInputError(`${operation} does not accept a handle`)
    return undefined
  }
  if (!handle || handle.length > 255 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(handle)) {
    throw new ShopifyCatalogInputError(`Invalid ${operation === 'product' ? 'product' : 'collection'} handle`)
  }
  return handle
}

function parseFirst(value: unknown): number {
  const raw = stringQueryValue(value)
  if (!raw) return 24
  const first = Number(raw)
  if (!Number.isInteger(first) || first < 1 || first > 250) {
    throw new ShopifyCatalogInputError('first must be an integer between 1 and 250')
  }
  return first
}

function parseBoolean(value: unknown, field: string): boolean {
  const raw = stringQueryValue(value)
  if (!raw) return false
  if (raw === 'true') return true
  if (raw === 'false') return false
  throw new ShopifyCatalogInputError(`${field} must be true or false`)
}

function parseOptionalText(value: unknown, field: string, maxLength: number): string | undefined {
  const text = stringQueryValue(value)
  const hasControlCharacter = [...text].some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 || code === 127
  })
  if (!text) return undefined
  if (text.length > maxLength || hasControlCharacter) {
    throw new ShopifyCatalogInputError(`${field} is invalid or too long`)
  }
  return text
}

function parseSortKey(value: unknown, operation: ShopifyCatalogOperation): ShopifyCatalogRequest['sortKey'] {
  const sortKey = stringQueryValue(value).toUpperCase()
  if (!sortKey) return undefined
  const supported = operation === 'collection'
    ? new Set(['BEST_SELLING', 'CREATED', 'ID', 'PRICE', 'TITLE', 'MANUAL', 'COLLECTION_DEFAULT'])
    : SORT_KEYS
  if (!supported.has(sortKey as ShopifyProductSortKey)) {
    throw new ShopifyCatalogInputError('sortKey is not supported')
  }
  return sortKey as ShopifyCatalogRequest['sortKey']
}

function parseFilters(value: unknown): ShopifyCollectionFilter[] | undefined {
  const text = stringQueryValue(value)
  if (!text) return undefined
  const invalid = () => new ShopifyCatalogInputError('Invalid collection filters')
  if (text.length > 5000) throw invalid()
  let parsed: unknown
  try { parsed = JSON.parse(text) } catch { throw invalid() }
  if (!Array.isArray(parsed) || parsed.length > 20) throw invalid()
  for (const filter of parsed) {
    if (!filter || typeof filter !== 'object' || Object.keys(filter).length !== 1) throw invalid()
    if ('available' in filter) {
      if (typeof filter.available !== 'boolean') throw invalid()
    } else if ('price' in filter) {
      const price = filter.price
      if (!price || typeof price !== 'object' || !Object.keys(price).length) throw invalid()
      if (Object.entries(price).some(([key, bound]) => !['min', 'max'].includes(key) || typeof bound !== 'number' || !Number.isFinite(bound) || bound < 0)) throw invalid()
      if (price.min != null && price.max != null && price.min > price.max) throw invalid()
    } else if ('variantOption' in filter) {
      const option = filter.variantOption
      if (!option || typeof option !== 'object' || Object.keys(option).length !== 2) throw invalid()
      if (![option.name, option.value].every(value => typeof value === 'string' && parseOptionalText(value, 'variantOption', 100))) throw invalid()
      if (!['Color', 'Colour', 'Size'].includes(option.name)) throw invalid()
    } else throw invalid()
  }
  return parsed
}

export function parseShopifyCatalogRequest(
  query: Record<string, unknown>,
  options: StorefrontContextOptions = {},
): ShopifyCatalogRequest {
  const operation = stringQueryValue(query.operation || query.type).toLowerCase() as ShopifyCatalogOperation
  if (!OPERATIONS.has(operation)) {
    throw new ShopifyCatalogInputError('Invalid catalog operation')
  }

  const bestSellers = operation === 'best-sellers'
  if (bestSellers && ['handle', 'productId', 'query', 'sortKey', 'filters', 'reverse'].some(key => query[key] != null)) {
    throw new ShopifyCatalogInputError('Best Sellers only accepts pagination and storefront context')
  }
  const collectionProducts = operation === 'collection-products'
  if (collectionProducts && ['productId', 'query', 'sortKey', 'filters', 'reverse'].some(key => query[key] != null)) {
    throw new ShopifyCatalogInputError('Collection products only accepts a handle, pagination, and storefront context')
  }
  const productId = stringQueryValue(query.productId)
  if (productId && (operation !== 'product' || !/^gid:\/\/shopify\/Product\/\d+$/.test(productId) || stringQueryValue(query.handle))) {
    throw new ShopifyCatalogInputError('Invalid product ID or conflicting handle')
  }
  const handle = bestSellers ? BEST_SELLERS_COLLECTION_HANDLE : productId ? undefined : parseHandle(query.handle, operation)
  const after = parseOptionalText(query.after, 'after', 500)
  const searchQuery = parseOptionalText(query.query, 'query', 250)
  if (operation === 'collection' && searchQuery) throw new ShopifyCatalogInputError('Use filters for collection products')
  if (operation !== 'collection' && query.filters != null) throw new ShopifyCatalogInputError('filters require a collection')
  const filters = parseFilters(query.filters)
  const sortKey = bestSellers || collectionProducts ? 'COLLECTION_DEFAULT' : parseSortKey(query.sortKey, operation)
  if (operation === 'search' && !searchQuery) {
    throw new ShopifyCatalogInputError('query is required for search')
  }

  let market
  try { market = resolveStorefrontContext({ country: query.country, language: query.language }, options) }
  catch { throw new ShopifyCatalogInputError('Invalid storefront context') }

  return {
    operation,
    ...(handle ? { handle } : {}),
    ...(productId ? { productId } : {}),
    ...(searchQuery ? { query: searchQuery } : {}),
    first: parseFirst(query.first),
    ...(after ? { after } : {}),
    ...(sortKey ? { sortKey } : {}),
    ...(filters ? { filters } : {}),
    reverse: parseBoolean(query.reverse, 'reverse'),
    country: market.countryCode,
    language: market.shopifyLanguage,
  }
}

const PRODUCT_FIELDS = (variantFirst: number, paginate = false, after = false) => `
  id
  handle
  title
  ${paginate ? 'description\n  descriptionHtml' : ''}
  availableForSale
  featuredImage { url altText }
  images(first: ${paginate ? 250 : 1}) { nodes { url altText width height } }
  ${paginate ? `detailImages: metafield(namespace: "custom", key: "detail_images") {
    references(first: 100) { nodes { ... on MediaImage { image { url altText width height } } } }
  }
  excludedGalleryImages: metafield(namespace: "custom", key: "excluded_gallery_images") {
    references(first: 100) { nodes { ... on MediaImage { image { url } } } }
  }` : ''}
  priceRange { minVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount currencyCode } }
  options { name values ${paginate ? 'optionValues { name swatch { color } }' : ''} }
  variants(first: ${variantFirst}${after ? ', after: $after' : ''}) {
    ${paginate ? 'pageInfo { hasNextPage endCursor }' : ''}
    nodes {
      id
      title
      sku
      availableForSale
      price { amount currencyCode }
      compareAtPrice { amount currencyCode }
      selectedOptions { name value }
      image { url altText }
    }
  }
`

function contextDirective(request: ShopifyCatalogRequest): string {
  const argumentsList = [
    request.country ? 'country: $country' : '',
    request.language ? 'language: $language' : '',
  ].filter(Boolean)
  return argumentsList.length ? ` @inContext(${argumentsList.join(', ')})` : ''
}

function contextDefinitions(request: ShopifyCatalogRequest): string {
  return [
    request.country ? '$country: CountryCode' : '',
    request.language ? '$language: LanguageCode' : '',
  ].filter(Boolean).join(', ')
}

function productListArguments(request: ShopifyCatalogRequest): string {
  return [
    'first: $first',
    request.after ? 'after: $after' : '',
    request.query ? 'query: $query' : '',
    request.sortKey ? 'sortKey: $sortKey' : '',
    request.reverse ? 'reverse: $reverse' : '',
  ].filter(Boolean).join(', ')
}

function productListVariables(request: ShopifyCatalogRequest): Record<string, unknown> {
  return {
    first: request.first,
    ...(request.after ? { after: request.after } : {}),
    ...(request.query ? { query: request.query } : {}),
    ...(request.sortKey ? { sortKey: request.sortKey } : {}),
    ...(request.reverse ? { reverse: true } : {}),
    ...(request.country ? { country: request.country } : {}),
    ...(request.language ? { language: request.language } : {}),
  }
}

export function buildShopifyCatalogQuery(request: ShopifyCatalogRequest): ShopifyCatalogQuery {
  const directive = contextDirective(request)
  const definitions = contextDefinitions(request)
  const variables = request.operation === 'product'
    ? {
        ...(request.productId ? { productId: request.productId } : { handle: request.handle }),
        ...(request.after ? { after: request.after } : {}),
        ...(request.country ? { country: request.country } : {}),
        ...(request.language ? { language: request.language } : {}),
      }
    : productListVariables(request)

  if (request.operation === 'product') {
    const selector = request.productId ? 'id: $productId' : 'handle: $handle'
    const selectorDefinition = request.productId ? '$productId: ID!' : '$handle: String!'
    const fields = PRODUCT_FIELDS(250, true, Boolean(request.after))
    return {
      query: `query Catalog(${selectorDefinition}${request.after ? ', $after: String' : ''}${definitions ? `, ${definitions}` : ''})${directive} {
  product(${selector}) {${fields}
    media(first: 250) {
      nodes {
        __typename
        ... on Video {
          id alt
          previewImage { url }
          sources { url mimeType }
        }
        ... on ExternalVideo {
          id alt host originUrl embedUrl
          previewImage { url }
        }
      }
    }
  }
}`,
      variables,
    }
  }

  if (request.operation === 'collection' || request.operation === 'best-sellers' || request.operation === 'collection-products') {
    const includeFacets = request.operation === 'collection'
    return {
      query: `query Catalog($handle: String!, $first: Int!${request.after ? ', $after: String' : ''}${request.filters ? ', $filters: [ProductFilter!]' : ''}${request.sortKey ? ', $sortKey: ProductCollectionSortKeys' : ''}${request.reverse ? ', $reverse: Boolean!' : ''}${definitions ? `, ${definitions}` : ''})${directive} {
  collection(handle: $handle) {
    ${includeFacets ? `handle
    title
    description
    image { url altText }` : ''}
    products(${productListArguments(request)}${request.filters ? ', filters: $filters' : ''}) {
      nodes {${PRODUCT_FIELDS(2)}
      }
      pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
      ${includeFacets ? 'filters { id label values { id label count input swatch { color image { image { url } } } } }' : ''}
    }
  }
}`,
      variables: { handle: request.handle, ...variables, ...(request.filters ? { filters: request.filters } : {}) },
    }
  }

  if (request.operation === 'collections') {
    return {
      query: `query Catalog($first: Int!${request.after ? ', $after: String' : ''}${definitions ? `, ${definitions}` : ''})${directive} {
  collections(first: $first${request.after ? ', after: $after' : ''}) {
    nodes {
      id
      handle
      title
      description
      image { url altText }
    }
    pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
  }
}`,
      variables,
    }
  }

  if (request.operation === 'search') {
    return {
      query: `query Catalog($first: Int!, $query: String!${request.after ? ', $after: String' : ''}${definitions ? `, ${definitions}` : ''})${directive} {
  search(first: $first, query: $query${request.after ? ', after: $after' : ''}, types: [PRODUCT]) {
    totalCount
    nodes {
      ... on Product {${PRODUCT_FIELDS(2)}
      }
    }
    pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
  }
}`,
      variables,
    }
  }

  return {
    query: `query Catalog($first: Int!${request.after ? ', $after: String' : ''}${request.query ? ', $query: String' : ''}${request.sortKey ? ', $sortKey: ProductSortKeys' : ''}${request.reverse ? ', $reverse: Boolean!' : ''}${definitions ? `, ${definitions}` : ''})${directive} {
  products(${productListArguments(request)}) {
    nodes {${PRODUCT_FIELDS(2)}
    }
    pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
  }
}`,
    variables,
  }
}
