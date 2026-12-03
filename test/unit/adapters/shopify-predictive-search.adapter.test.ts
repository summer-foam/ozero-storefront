import { describe, expect, it, vi } from 'vitest'
import { VIP_PRODUCT_HANDLE } from '~~/config/vip-campaign'
import {
  mapShopifyPredictiveSearch,
  parsePredictiveHighlightSegments,
} from '~~/services/adapters/shopify-predictive-search.adapter'
import {
  ShopifyPredictiveSearchInputError,
  fetchShopifyPredictiveSearch,
  parseShopifyPredictiveSearchRequest,
} from '~~/services/shopify/predictive-search'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'

describe('shopify-predictive-search adapter & service', () => {
  it('parses <mark> tokens safely without allowing arbitrary HTML', () => {
    const segments = parsePredictiveHighlightSegments(
      'winter gloves',
      '<mark>win</mark>ter <script>alert(1)</script><mark>gloves</mark>',
    )
    expect(segments).toEqual([
      { text: 'win', highlight: true },
      { text: 'ter alert(1)', highlight: false },
      { text: 'gloves', highlight: true },
    ])
  })

  it('filters private VIP products and deduplicates query suggestions', () => {
    const payload = {
      queries: [
        { text: 'Winter Gloves', styledText: '<mark>Winter</mark> Gloves' },
        { text: 'winter gloves', styledText: 'winter gloves' },
      ],
      products: [
        {
          id: 'gid://shopify/Product/1',
          handle: VIP_PRODUCT_HANDLE,
          title: 'Private VIP Glove',
          availableForSale: true,
          priceRange: { minVariantPrice: { amount: '99.00', currencyCode: 'USD' } },
        },
        {
          id: 'gid://shopify/Product/2',
          handle: 'ozero-winter-gloves',
          title: 'OZERO Winter Gloves',
          availableForSale: true,
          featuredImage: { url: 'https://cdn.shopify.com/winter.jpg' },
          priceRange: { minVariantPrice: { amount: '29.00', currencyCode: 'USD' } },
        },
      ],
      collections: [
        { id: 'gid://shopify/Collection/1', handle: 'winter', title: 'Winter Collection', image: { url: 'https://cdn.shopify.com/col.jpg' } },
      ],
      articles: [
        { id: 'gid://shopify/Article/1', handle: 'cold-weather-guide', title: 'Cold Weather Guide', publishedAt: '2026-01-01T00:00:00Z', blog: { handle: 'journal' } },
        { id: 'gid://shopify/Article/2', handle: 'store-news', title: 'Store News', publishedAt: '2026-01-01T00:00:00Z', blog: { handle: 'news' } },
        { id: 'gid://shopify/Article/3', handle: 'scheduled', title: 'Scheduled', publishedAt: '2099-01-01T00:00:00Z', blog: { handle: 'journal' } },
      ],
    }
    const result = mapShopifyPredictiveSearch('gloves', payload, 'journal')

    expect(result.queries).toHaveLength(1)
    expect(result.queries[0]!.text).toBe('Winter Gloves')
    expect(result.products).toHaveLength(1)
    expect(result.products[0]!.slug).toBe('ozero-winter-gloves')
    expect(result.collections[0]).toMatchObject({ handle: 'winter', title: 'Winter Collection' })
    expect(result.articles).toEqual([expect.objectContaining({ handle: 'cold-weather-guide', title: 'Cold Weather Guide' })])
    expect(mapShopifyPredictiveSearch('gloves', payload).articles).toEqual([])
  })

  it('validates request inputs and queries Storefront predictiveSearch with @inContext', async () => {
    expect(() => parseShopifyPredictiveSearchRequest({})).toThrow(ShopifyPredictiveSearchInputError)
    expect(() => parseShopifyPredictiveSearchRequest({ q: 'a'.repeat(101) })).toThrow(ShopifyPredictiveSearchInputError)
    expect(() => parseShopifyPredictiveSearchRequest({ q: 'gloves', limit: '99' })).toThrow(ShopifyPredictiveSearchInputError)

    const parsed = parseShopifyPredictiveSearchRequest({ q: '  gloves  ', limit: '4', country: 'US', language: 'EN' })
    expect(parsed).toEqual({ query: 'gloves', limit: 4, country: 'US', language: 'EN' })

    const query = vi.fn().mockResolvedValue({
      predictiveSearch: {
        queries: [{ text: 'gloves', styledText: '<mark>gloves</mark>' }],
        products: [],
        collections: [],
        articles: [],
      },
    })
    const client: StorefrontGraphqlClient = { query }
    const result = await fetchShopifyPredictiveSearch(parsed, client)

    expect(query).toHaveBeenCalledOnce()
    expect(query.mock.calls[0]![0]).toContain('predictiveSearch(')
    expect(query.mock.calls[0]![0]).toContain('types: [QUERY, PRODUCT, COLLECTION]')
    expect(query.mock.calls[0]![0]).not.toContain('articles {')
    expect(query.mock.calls[0]![1]).toEqual({ query: 'gloves', limit: 4, country: 'US', language: 'EN' })
    expect(result.queries[0]!.text).toBe('gloves')

    await fetchShopifyPredictiveSearch(parsed, client, 'journal')
    expect(query.mock.calls[1]![0]).toContain('types: [QUERY, PRODUCT, COLLECTION, ARTICLE]')
    expect(query.mock.calls[1]![0]).toContain('blog { handle }')
  })

  it('recognizes the requested locale for journal eligibility while preserving explicit language', () => {
    expect(parseShopifyPredictiveSearchRequest({ q: 'glove', locale: 'ja' })).toEqual({
      query: 'glove', limit: 6, country: 'JP', language: 'JA',
    })
    expect(parseShopifyPredictiveSearchRequest({ q: 'glove', locale: 'ja', language: 'EN' }).language).toBe('EN')
  })
})
