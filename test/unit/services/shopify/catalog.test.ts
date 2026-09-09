import { describe, expect, it, vi } from 'vitest'
import { fetchShopifyCatalog } from '../../../../services/shopify/catalog'
import { parseShopifyCatalogRequest } from '../../../../server/utils/shopify/catalog'

describe('Shopify catalog service', () => {
  it('preserves the search total independently from page size', async () => {
    const client = { query: vi.fn().mockResolvedValue({ search: {
      totalCount: 301,
      nodes: [],
      pageInfo: { hasNextPage: true, hasPreviousPage: true, endCursor: 'next' },
    } }) }
    const result = await fetchShopifyCatalog(parseShopifyCatalogRequest({ operation: 'search', query: 'glove', first: 12, after: 'previous' }), client)
    expect(result).toMatchObject({ products: [], totalCount: 301, pageInfo: { endCursor: 'next' } })
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('totalCount'), expect.objectContaining({ after: 'previous', first: 12 }))
  })
  it('returns a stable product detail and forwards contextual variables', async () => {
    const client = {
      query: vi.fn().mockResolvedValue({
        product: {
          id: 'gid://shopify/Product/1',
          handle: 'winter-glove',
          title: 'Winter Glove',
          availableForSale: true,
          featuredImage: { url: 'https://cdn.example/cover.jpg' },
          priceRange: { minVariantPrice: { amount: '29.00', currencyCode: 'USD' } },
          variants: { nodes: [] },
        },
      }),
    }
    const request = parseShopifyCatalogRequest({
      operation: 'product',
      handle: 'winter-glove',
      country: 'US',
      language: 'EN',
    })

    const result = await fetchShopifyCatalog(request, client)

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('product(handle: $handle)'),
      { handle: 'winter-glove', country: 'US', language: 'EN' },
    )
    expect(result).toMatchObject({
      product: {
        id: 'gid://shopify/Product/1',
        slug: 'winter-glove',
        title: 'Winter Glove',
        price: 29,
        currency: 'USD',
      },
    })
  })

  it('maps a product connection while preserving cursor pagination', async () => {
    const client = {
      query: vi.fn().mockResolvedValue({
        products: {
          nodes: [{
            id: 'gid://shopify/Product/2',
            handle: 'rain-shell',
            title: 'Rain Shell',
            availableForSale: false,
            priceRange: { minVariantPrice: { amount: '80.00', currencyCode: 'USD' } },
            variants: { nodes: [] },
          }],
          pageInfo: {
            hasNextPage: true,
            hasPreviousPage: false,
            startCursor: 'start',
            endCursor: 'end',
          },
        },
      }),
    }

    const result = await fetchShopifyCatalog(
      parseShopifyCatalogRequest({ operation: 'products', first: '1' }),
      client,
    )

    expect(result).toEqual({
      products: [{
        id: 'gid://shopify/Product/2',
        slug: 'rain-shell',
        title: 'Rain Shell',
        image: '',
        price: 80,
        currency: 'USD',
        available: false,
      }],
      pageInfo: {
        hasNextPage: true,
        hasPreviousPage: false,
        startCursor: 'start',
        endCursor: 'end',
      },
    })
  })
})
