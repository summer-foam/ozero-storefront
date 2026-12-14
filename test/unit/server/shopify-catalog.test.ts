import { describe, expect, it } from 'vitest'
import {
  buildShopifyCatalogQuery,
  parseShopifyCatalogRequest,
} from '../../../server/utils/shopify/catalog'

describe('Shopify catalog request boundary', () => {
  it('loads cart products by validated product ID in the current market', () => {
    const built = buildShopifyCatalogQuery(parseShopifyCatalogRequest({ operation: 'product', productId: 'gid://shopify/Product/1', country: 'JP', language: 'JA' }))
    expect(built.query).toContain('product(id: $productId)')
    expect(built.variables).toEqual({ productId: 'gid://shopify/Product/1', country: 'JP', language: 'JA' })
    expect(() => parseShopifyCatalogRequest({ operation: 'product', productId: 'gid://shopify/ProductVariant/1' })).toThrow()
    expect(() => parseShopifyCatalogRequest({ operation: 'product', productId: 'gid://shopify/Product/1', handle: 'gloves' })).toThrow()
  })
  it('requests playable media only for PDP, keeping catalog lists lean', () => {
    const detail = buildShopifyCatalogQuery(parseShopifyCatalogRequest({ operation: 'product', handle: 'winter-glove' }))
    expect(detail.query).toContain('media(first: 250)')
    expect(detail.query).toContain('optionValues { name swatch { color } }')
    expect(detail.query).toContain('... on Video')
    expect(detail.query).toContain('sources { url mimeType }')
    expect(detail.query).toContain('... on ExternalVideo')
    expect(detail.query).toContain('embedUrl')
    expect(detail.query).toContain('key: "detail_images"')
    expect(detail.query).toContain('images(first: 250)')
    const list = buildShopifyCatalogQuery(parseShopifyCatalogRequest({ operation: 'products' }))
    expect(list.query).not.toContain('media(')
    expect(list.query).not.toContain('optionValues')
    expect(list.query).not.toContain('descriptionHtml')
    expect(list.query).not.toContain('detail_images')
    expect(list.query).toContain('images(first: 1)')
  })
  it('passes structured collection filters and collection-specific sort keys', () => {
    const filters = [{ variantOption: { name: 'Colour', value: 'Sand' } }, { price: { min: 12.5, max: 40 } }, { available: true }]
    const built = buildShopifyCatalogQuery(parseShopifyCatalogRequest({
      operation: 'collection', handle: 'men', filters: JSON.stringify(filters), sortKey: 'CREATED', after: 'page-two',
    }))
    expect(built.variables).toMatchObject({ filters, sortKey: 'CREATED', after: 'page-two' })
    expect(built.query).toContain('$filters: [ProductFilter!]')
    expect(built.query).toContain('$sortKey: ProductCollectionSortKeys')
    expect(built.query).toContain('filters: $filters')
    expect(built.query).toContain('filters { id label values { id label count input swatch { color image { image { url } } } } }')
    expect(built.query).not.toContain('query: $query')
  })

  it('queries the fixed Best Sellers collection in its default order without facets or reverse', () => {
    const base = { operation: 'best-sellers', country: 'JP', language: 'JA' }
    const home = buildShopifyCatalogQuery(parseShopifyCatalogRequest({ ...base, first: 8 }))
    const next = buildShopifyCatalogQuery(parseShopifyCatalogRequest({ ...base, first: 12, after: 'manual-cursor' }))
    expect(home.variables).toEqual({ handle: 'best-sellers', first: 8, sortKey: 'COLLECTION_DEFAULT', country: 'JP', language: 'JA' })
    expect(next.variables).toEqual({ ...home.variables, first: 12, after: 'manual-cursor' })
    expect(next.query).toContain('collection(handle: $handle)')
    expect(next.query).toContain('$sortKey: ProductCollectionSortKeys')
    expect(next.query).toContain('products(first: $first, after: $after, sortKey: $sortKey)')
    expect(next.query).not.toMatch(/filters|reverse/)
    for (const override of [{ handle: 'men' }, { sortKey: 'BEST_SELLING' }, { reverse: true }, { filters: '[]' }]) {
      expect(() => parseShopifyCatalogRequest({ ...base, ...override })).toThrow(/Best Sellers only accepts/)
    }
  })

  it('accepts a handle and cursor for lightweight collection products', () => {
    const base = { operation: 'collection-products', handle: 'only-at-ozero', after: 'next', first: 12, country: 'JP', language: 'JA' }
    const built = buildShopifyCatalogQuery(parseShopifyCatalogRequest(base))
    const bestSellers = buildShopifyCatalogQuery(parseShopifyCatalogRequest({ ...base, operation: 'best-sellers', handle: undefined }))

    expect(built.query).toBe(bestSellers.query)
    expect(built.variables).toEqual({ ...bestSellers.variables, handle: 'only-at-ozero' })
    expect(() => parseShopifyCatalogRequest({ ...base, handle: undefined })).toThrow(/invalid collection handle/i)
    expect(() => parseShopifyCatalogRequest({ ...base, handle: '../products' })).toThrow(/invalid collection handle/i)
    expect(() => parseShopifyCatalogRequest({ ...base, filters: '[]' })).toThrow(/only accepts/i)
  })

  it('rejects malformed filters and parameters unsupported by collection.products', () => {
    const base = { operation: 'collection', handle: 'men' }
    for (const filters of ['{', '{}', '[{"available":"true"}]', '[{"price":{"min":-1}}]', '[{"price":{"min":50,"max":10}}]', '[{"variantOption":{"name":"Color"}}]', '[{"variantOption":{"name":"Material","value":"Cotton"}}]', '[{"unknown":true}]']) {
      expect(() => parseShopifyCatalogRequest({ ...base, filters })).toThrow()
    }
    expect(() => parseShopifyCatalogRequest({ ...base, query: 'variants.price:>10' })).toThrow()
    expect(() => parseShopifyCatalogRequest({ ...base, sortKey: 'CREATED_AT' })).toThrow()
    expect(() => parseShopifyCatalogRequest({ operation: 'products', sortKey: 'CREATED' })).toThrow()
  })
  it('normalizes operation, pagination, country, and language inputs', () => {
    expect(parseShopifyCatalogRequest({
      operation: 'products',
      first: '48',
      after: 'cursor-1',
      country: 'kr',
      language: 'ko-KR',
      query: 'tag:summer',
    })).toEqual({
      operation: 'products',
      first: 48,
      after: 'cursor-1',
      country: 'KR',
      language: 'KO',
      query: 'tag:summer',
      reverse: false,
    })
  })

  it('rejects unknown operations, unsafe handles, and invalid pagination', () => {
    expect(() => parseShopifyCatalogRequest({ operation: 'admin' })).toThrowError(/invalid catalog operation/i)
    expect(() => parseShopifyCatalogRequest({ operation: 'product', handle: '../admin' })).toThrowError(/invalid product handle/i)
    expect(() => parseShopifyCatalogRequest({ operation: 'products', first: '251' })).toThrowError(/first must be/i)
    expect(() => parseShopifyCatalogRequest({ operation: 'products', query: 'tag:\u0000summer' })).toThrowError(/query is invalid/i)
  })

  it('builds a contextual product query with typed variables', () => {
    const request = parseShopifyCatalogRequest({
      operation: 'product',
      handle: 'winter-glove',
      country: 'US',
      language: 'EN',
    })
    const built = buildShopifyCatalogQuery(request)

    expect(built.variables).toEqual({
      handle: 'winter-glove',
      country: 'US',
      language: 'EN',
    })
    expect(built.query).toContain('query Catalog($handle: String!, $country: CountryCode, $language: LanguageCode)')
    expect(built.query).toContain('@inContext(country: $country, language: $language)')
    expect(built.query).toContain('product(handle: $handle)')
    expect(built.query).toContain('variants(first: 250)')
  })

  it('builds a paginated product list query without an untrusted query fragment', () => {
    const request = parseShopifyCatalogRequest({
      operation: 'products',
      query: 'tag:summer',
      first: '24',
      reverse: 'true',
    })
    const built = buildShopifyCatalogQuery(request)

    expect(built.variables).toEqual({
      first: 24,
      query: 'tag:summer',
      reverse: true,
      country: 'US',
      language: 'EN',
    })
    expect(built.query).toContain('products(first: $first, query: $query, reverse: $reverse)')
    expect(built.query).not.toContain('tag:summer')
  })

  it('selects product fields through ProductConnection nodes', () => {
    const productList = buildShopifyCatalogQuery(parseShopifyCatalogRequest({
      operation: 'products',
      first: '12',
    }))
    const collection = buildShopifyCatalogQuery(parseShopifyCatalogRequest({
      operation: 'collection',
      handle: 'men',
      first: '12',
    }))

    expect(productList.query).toMatch(/products\(first: \$first\) \{\s+nodes \{\s+id/)
    expect(collection.query).toMatch(/products\(first: \$first\) \{\s+nodes \{\s+id/)
  })

  it('requires a handle for a collection and a keyword for search', () => {
    expect(() => parseShopifyCatalogRequest({ operation: 'collection' })).toThrowError(/invalid collection handle/i)
    expect(() => parseShopifyCatalogRequest({ operation: 'search' })).toThrowError(/query is required/i)
  })

  it('builds Shopify product search and collection-list queries', () => {
    const search = buildShopifyCatalogQuery(parseShopifyCatalogRequest({
      operation: 'search',
      query: 'winter glove',
      first: '12',
      country: 'US',
    }))
    expect(search.query).toContain('search(first: $first, query: $query, types: [PRODUCT])')
    expect(search.query).toContain('... on Product')

    const collections = buildShopifyCatalogQuery(parseShopifyCatalogRequest({
      operation: 'collections',
      first: '20',
    }))
    expect(collections.query).toContain('collections(first: $first)')
    expect(collections.query).toContain('handle')
  })
})
