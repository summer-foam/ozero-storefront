export type ShopifyCatalogOperation = 'product' | 'products' | 'collection' | 'collections' | 'search'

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
  query?: string
  first: number
  after?: string
  sortKey?: ShopifyProductSortKey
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

const OPERATIONS = new Set<ShopifyCatalogOperation>(['product', 'products', 'collection', 'collections', 'search'])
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

function parseCountry(value: unknown): string | undefined {
  const country = stringQueryValue(value).toUpperCase()
  if (!country) return undefined
  if (!/^[A-Z]{2}$/.test(country)) {
    throw new ShopifyCatalogInputError('country must be a two-letter ISO code')
  }
  return country
}

function parseLanguage(value: unknown): string | undefined {
  const language = stringQueryValue(value).replace('-', '_').toUpperCase()
  if (!language) return undefined
  if (!/^[A-Z]{2,3}(?:_[A-Z]{2})?$/.test(language)) {
    throw new ShopifyCatalogInputError('language must be a Shopify language code')
  }
  return language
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

function parseSortKey(value: unknown): ShopifyProductSortKey | undefined {
  const sortKey = stringQueryValue(value).toUpperCase()
  if (!sortKey) return undefined
  if (!SORT_KEYS.has(sortKey as ShopifyProductSortKey)) {
    throw new ShopifyCatalogInputError('sortKey is not supported')
  }
  return sortKey as ShopifyProductSortKey
}

export function parseShopifyCatalogRequest(query: Record<string, unknown>): ShopifyCatalogRequest {
  const operation = stringQueryValue(query.operation || query.type).toLowerCase() as ShopifyCatalogOperation
  if (!OPERATIONS.has(operation)) {
    throw new ShopifyCatalogInputError('Invalid catalog operation')
  }

  const handle = parseHandle(query.handle, operation)
  const after = parseOptionalText(query.after, 'after', 500)
  const searchQuery = parseOptionalText(query.query, 'query', 250)
  if (operation === 'search' && !searchQuery) {
    throw new ShopifyCatalogInputError('query is required for search')
  }

  return {
    operation,
    ...(handle ? { handle } : {}),
    ...(searchQuery ? { query: searchQuery } : {}),
    first: parseFirst(query.first),
    ...(after ? { after } : {}),
    ...(parseSortKey(query.sortKey) ? { sortKey: parseSortKey(query.sortKey) } : {}),
    reverse: parseBoolean(query.reverse, 'reverse'),
    ...(parseCountry(query.country) ? { country: parseCountry(query.country) } : {}),
    ...(parseLanguage(query.language) ? { language: parseLanguage(query.language) } : {}),
  }
}

const PRODUCT_FIELDS = (variantFirst: number) => `
  id
  handle
  title
  description
  descriptionHtml
  availableForSale
  featuredImage { url altText }
  images(first: 50) { nodes { url altText } }
  priceRange { minVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount currencyCode } }
  options { name values }
  variants(first: ${variantFirst}) {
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
        handle: request.handle,
        ...(request.country ? { country: request.country } : {}),
        ...(request.language ? { language: request.language } : {}),
      }
    : productListVariables(request)

  if (request.operation === 'product') {
    return {
      query: `query Catalog($handle: String!${definitions ? `, ${definitions}` : ''})${directive} {
  product(handle: $handle) {${PRODUCT_FIELDS(250)}
  }
}`,
      variables,
    }
  }

  if (request.operation === 'collection') {
    return {
      query: `query Catalog($handle: String!, $first: Int!${request.after ? ', $after: String' : ''}${request.query ? ', $query: String' : ''}${request.sortKey ? ', $sortKey: ProductSortKeys' : ''}${request.reverse ? ', $reverse: Boolean!' : ''}${definitions ? `, ${definitions}` : ''})${directive} {
  collection(handle: $handle) {
    handle
    title
    description
    image { url altText }
    products(${productListArguments(request)}) {
      nodes {${PRODUCT_FIELDS(2)}
      }
      pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
    }
  }
}`,
      variables: { handle: request.handle, ...variables },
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
