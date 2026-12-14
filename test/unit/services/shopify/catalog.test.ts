import { describe, expect, it, vi } from 'vitest'
import { fetchShopifyCatalog } from '../../../../services/shopify/catalog'
import { parseShopifyCatalogRequest } from '../../../../server/utils/shopify/catalog'

describe('Shopify catalog service', () => {
  it('loads all variant pages for cart editing by product ID', async () => {
    const client = { query: vi.fn()
      .mockResolvedValueOnce({ product: { id: 'gid://shopify/Product/1', variants: { nodes: [{ id: 'v1', title: 'Black / M' }], pageInfo: { hasNextPage: true, endCursor: 'next' } } } })
      .mockResolvedValueOnce({ product: { id: 'gid://shopify/Product/1', variants: { nodes: [{ id: 'v2', title: 'Black / L' }], pageInfo: { hasNextPage: false } } } }) }
    const result = await fetchShopifyCatalog(parseShopifyCatalogRequest({ operation: 'product', productId: 'gid://shopify/Product/1' }), client)
    expect(result).toMatchObject({ product: { variants: [{ skuId: 'v1', title: 'Black / M' }, { skuId: 'v2', title: 'Black / L' }] } })
    expect(client.query).toHaveBeenLastCalledWith(expect.stringContaining('after: $after'), expect.objectContaining({ after: 'next' }))
  })
  it('returns collection specifications and a count independent of the returned page', async () => {
    const client = { query: vi.fn().mockResolvedValue({ collection: { handle: 'men', products: {
      nodes: [{ id: '1', handle: 'glove' }],
      pageInfo: { hasNextPage: true, hasPreviousPage: false, endCursor: 'next' },
      filters: [
        { id: 'filter.v.availability', values: [{ count: 30, input: '{"available":true}' }, { count: 3, input: '{"available":false}' }] },
        { id: 'filter.v.price', values: [{ input: '{"price":{"min":0,"max":99.5}}' }] },
        { id: 'filter.v.option.color', values: [{ input: '{"variantOption":{"name":"Color","value":"Yellow"}}' }] },
        { id: 'filter.v.option.size', values: [{ input: '{"variantOption":{"name":"Size","value":"XL"}}' }] },
      ],
    } } }) }
    const result = await fetchShopifyCatalog(parseShopifyCatalogRequest({ operation: 'collection', handle: 'men', first: 1 }), client)
    expect(result).toMatchObject({ totalCount: 33, spec: { maxPrice: 99.5, facets: [
      { id: '5', optionName: 'Color', values: [{ id: 'Yellow' }] },
      { id: '6', optionName: 'Size', values: [{ id: 'XL' }] },
    ] } })
  })

  it('recognizes the Colour facet when validating a filtered result', async () => {
    const request = { operation: 'collection' as const, handle: 'men', first: 12, filters: [{ variantOption: { name: 'Colour', value: 'Yellow' } }] }
    const client = { query: vi.fn().mockResolvedValue({ collection: { products: {
      nodes: [{ id: 'p1' }], filters: [{ id: 'filter.v.option.colour', values: [{ input: '{"variantOption":{"name":"Colour","value":"Yellow"}}' }] }],
    } } }) }
    await expect(fetchShopifyCatalog(request, client)).resolves.toMatchObject({ spec: { facets: [{ optionName: 'Colour' }] } })
    await expect(fetchShopifyCatalog({ ...request, filters: [{ variantOption: { name: 'Color', value: 'Yellow' } }] }, client))
      .rejects.toThrow('Shopify collection option filter is not configured')
  })
  it.each([undefined, 'manual-cursor'])('paginates manual best sellers without availability facets (cursor: %s)', async (after) => {
    const pageInfo = { hasNextPage: !after, hasPreviousPage: Boolean(after), endCursor: 'next' }
    const client = { query: vi.fn().mockResolvedValue({ collection: { products: {
      nodes: [{ id: '2', handle: 'second' }, { id: '1', handle: 'first' }], pageInfo,
    } } }) }
    const request = { first: 12, after }

    const result = await fetchShopifyCatalog(parseShopifyCatalogRequest({ ...request, operation: 'best-sellers' }), client)

    expect(result).toMatchObject({ collection: { products: [{ id: '2' }, { id: '1' }], pageInfo } })
    expect(result).not.toHaveProperty('collection.totalCount')
    await expect(fetchShopifyCatalog(parseShopifyCatalogRequest({ ...request, operation: 'collection', handle: 'best-sellers' }), client))
      .rejects.toThrow('Shopify availability filter is required for collection counts')
  })

  it('maps Only at OZERO products through the catalog card adapter without requiring facets', async () => {
    const pageInfo = { hasNextPage: true, hasPreviousPage: false, endCursor: 'next-exclusive' }
    const client = { query: vi.fn().mockResolvedValue({ collection: { products: {
      nodes: [{ id: '2', handle: 'exclusive-glove', title: 'Exclusive Glove', featuredImage: { url: '/glove.jpg' }, priceRange: { minVariantPrice: { amount: '29.00', currencyCode: 'USD' } }, availableForSale: true }],
      pageInfo,
    } } }) }
    const request = parseShopifyCatalogRequest({ operation: 'collection-products', handle: 'only-at-ozero' })

    await expect(fetchShopifyCatalog(request, client)).resolves.toEqual({ collection: { products: [{
      id: '2', slug: 'exclusive-glove', title: 'Exclusive Glove', image: '/glove.jpg', price: 29, currency: 'USD', available: true,
    }], pageInfo } })
  })

  it.each([
    { operation: 'best-sellers' },
    { operation: 'collection-products', handle: 'only-at-ozero' },
  ])('distinguishes a missing collection from an empty collection for $operation', async (query) => {
    const client = { query: vi.fn()
      .mockResolvedValueOnce({ collection: null })
      .mockResolvedValueOnce({ collection: { products: { nodes: [] } } }) }
    const request = parseShopifyCatalogRequest({ ...query, first: 8 })

    await expect(fetchShopifyCatalog(request, client)).resolves.toEqual({ collection: null })
    await expect(fetchShopifyCatalog(request, client)).resolves.toEqual({ collection: {
      products: [], pageInfo: { hasNextPage: false, hasPreviousPage: false },
    } })
  })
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
