import { describe, expect, it } from 'vitest'
import {
  buildShopifyCatalogQuery,
  parseShopifyCatalogRequest,
} from '../../../server/utils/shopify/catalog'

describe('Shopify catalog request boundary', () => {
  it('normalizes operation, pagination, country, and language inputs', () => {
    expect(parseShopifyCatalogRequest({
      operation: 'products',
      first: '48',
      after: 'cursor-1',
      country: 'ca',
      language: 'zh-CN',
      query: 'tag:summer',
    })).toEqual({
      operation: 'products',
      first: 48,
      after: 'cursor-1',
      country: 'CA',
      language: 'ZH_CN',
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
