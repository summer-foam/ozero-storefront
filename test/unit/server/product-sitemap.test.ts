import { createError } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STOREFRONT_COLLECTIONS } from '../../../config/storefront-collections'
import { listProductSlugs } from '../../../services/mock/product.mock'
import { clearStorefrontCache } from '../../../server/utils/shopify/storefront-cache'

// Exercise a future approved multi-market release; production release controls
// themselves are verified separately in storefront-context.test.ts.
vi.mock('../../../config/storefront-markets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../config/storefront-markets')>()
  return { ...actual, INDEXABLE_STOREFRONT_MARKETS: actual.ENABLED_STOREFRONT_MARKETS.filter(market => market.locale !== 'ko').map(market => ({ ...market, indexable: true })) }
})

vi.mock('nitropack/runtime', () => ({
  useRuntimeConfig: () => globalThis.useRuntimeConfig(),
  defineCachedFunction: (handler: unknown) => handler,
}))

const updatedAt = '2026-09-08T10:00:00Z'
const entry = (id: string, handle: string, date = updatedAt) => ({ id, handle, updatedAt: date })
const articleEntry = (id: string, handle: string, date = updatedAt) => ({ id, handle, publishedAt: date })

function pageFor(
  field: 'products' | 'collections' | 'articles',
  nodes: unknown[],
  hasNextPage = false,
  endCursor: string | null = null,
) {
  return {
    data: { [field]: { nodes, pageInfo: { hasNextPage, endCursor } } },
  }
}

function queryField(query: string): 'products' | 'collections' | 'articles' {
  if (query.includes('CollectionSitemap')) return 'collections'
  if (query.includes('ArticleSitemap')) return 'articles'
  return 'products'
}

describe('storefront sitemap source', () => {
  let config: { public: { useMock: boolean | string }; shopify: Record<string, string> }
  let fetcher: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    await clearStorefrontCache()
    config = {
      public: { useMock: false },
      shopify: {
        storeDomain: 'sitemap-test.myshopify.com',
        storefrontPrivateToken: 'private-test-token',
        storefrontApiVersion: '2026-07',
      },
    }
    fetcher = vi.fn().mockImplementation(async (_url, { body }) => pageFor(queryField(String(body.query)), []))
    vi.stubGlobal('useRuntimeConfig', () => config)
    vi.stubGlobal('$fetch', fetcher)
    vi.stubGlobal('createError', createError)
    // Nitro wrappers are supplied by the runtime; exercise their real callback.
    vi.stubGlobal('defineSitemapEventHandler', (handler: unknown) => handler)
  })

  afterEach(() => vi.unstubAllGlobals())

  async function run() {
    const { default: handler } = await import('../../../server/api/__sitemap__/urls')
    return handler({} as never)
  }

  it('reads products, collections, and published articles across markets with hreflang alternatives', async () => {
    fetcher.mockImplementation(async (_url, { body }) => {
      const field = queryField(String(body.query))
      expect(body.variables.first).toBe(250)
      if (field === 'products') {
        if (body.variables.country === 'US') {
          expect(body.variables.language).toBe('EN')
          return body.variables.after === 'us-next'
            ? pageFor('products', [entry('2', 'sold-out-glove'), entry('1', 'winter-glove')])
            : pageFor('products', [entry('1', 'winter-glove')], true, 'us-next')
        }
        expect(body.variables).toMatchObject({ country: 'JP', language: 'JA' })
        return pageFor('products', [entry('1', 'fuyu-glove')])
      }
      if (field === 'collections') {
        return body.variables.country === 'US'
          ? pageFor('collections', [entry('c1', 'gardening-gloves')])
          : pageFor('collections', [entry('c1', 'gardening-gloves')])
      }
      return body.variables.country === 'US'
        ? pageFor('articles', [articleEntry('a1', 'winter-care-guide')])
        : pageFor('articles', [])
    })

    const urls = await run()
    expect(urls).toEqual(expect.arrayContaining([
      expect.objectContaining({ loc: '/product/winter-glove', lastmod: '2026-09-08T10:00:00.000Z' }),
      expect.objectContaining({ loc: '/product/sold-out-glove' }),
      expect.objectContaining({ loc: '/ja/product/fuyu-glove' }),
      expect.objectContaining({ loc: '/collections/gardening-gloves', priority: 0.7 }),
      expect.objectContaining({ loc: '/ja/collections/gardening-gloves', priority: 0.7 }),
      expect.objectContaining({ loc: '/blog/winter-care-guide', priority: 0.7 }),
    ]))
    expect(urls).toHaveLength(6)
    const productAlternatives = [
      { hreflang: 'en-US', href: '/product/winter-glove' },
      { hreflang: 'ja-JP', href: '/ja/product/fuyu-glove' },
      { hreflang: 'x-default', href: '/product/winter-glove' },
    ]
    expect(urls?.find(url => url.loc === '/product/winter-glove')?.alternatives).toEqual(productAlternatives)
    expect(urls?.find(url => url.loc === '/ja/product/fuyu-glove')?.alternatives).toEqual(productAlternatives)
    expect(urls?.find(url => url.loc === '/collections/gardening-gloves')?.alternatives).toEqual([
      { hreflang: 'en-US', href: '/collections/gardening-gloves' },
      { hreflang: 'ja-JP', href: '/ja/collections/gardening-gloves' },
      { hreflang: 'x-default', href: '/collections/gardening-gloves' },
    ])
    expect(fetcher.mock.calls[0]?.[1].headers['Shopify-Storefront-Private-Token']).toBe('private-test-token')
  })

  it('keeps a legitimately empty Shopify catalog empty, including string false runtime overrides', async () => {
    config.public.useMock = 'false'
    expect(await run()).toEqual([])
  })

  it('keeps mock products and mock collections available without Shopify credentials or requests', async () => {
    config.public.useMock = true
    config.shopify = {}
    const urls = await run()
    expect(urls?.map(url => url.loc)).toEqual([
      ...listProductSlugs().map(slug => `/product/${slug}`),
      ...STOREFRONT_COLLECTIONS.map(collection => `/collections/${collection.slug}`),
    ])
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('omits invalid handles and invalid dates without generating broken links', async () => {
    fetcher.mockImplementation(async (_url, { body }) => {
      const field = queryField(String(body.query))
      if (field === 'products' && body.variables.country === 'US') {
        return pageFor('products', [entry('1', '../admin'), entry('2', ''), entry('3', 'valid-glove', 'bad-date')])
      }
      return pageFor(field, [])
    })
    const urls = await run()
    expect(urls).toHaveLength(1)
    expect(urls?.[0]).toMatchObject({ loc: '/product/valid-glove' })
    expect(urls?.[0]).not.toHaveProperty('lastmod')
  })

  it('returns 503 when Shopify credentials are missing instead of publishing mock URLs', async () => {
    config.shopify.storefrontPrivateToken = ''
    await expect(run()).rejects.toMatchObject({ statusCode: 503 })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('rejects partial GraphQL results and hides upstream error details', async () => {
    fetcher.mockResolvedValue({
      ...pageFor('products', [entry('1', 'partial-glove')]),
      errors: [{ message: 'sensitive upstream details' }],
    })
    await expect(run()).rejects.toMatchObject({
      statusCode: 502,
      statusMessage: 'Shopify product sitemap is temporarily unavailable',
    })
  })

  it('rejects a failed later page instead of returning a truncated sitemap', async () => {
    fetcher.mockImplementation(async (_url, { body }) => {
      const field = queryField(String(body.query))
      if (field !== 'products') return pageFor(field, [])
      if (body.variables.after) throw new Error('upstream timeout')
      return pageFor('products', [entry('1', 'winter-glove')], true, 'next')
    })
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
  })

  it.each([null, 'same-cursor'])('rejects missing or repeated continuation cursors (%s)', async (cursor) => {
    fetcher.mockImplementation(async (_url, { body }) => {
      const field = queryField(String(body.query))
      if (field === 'products') return pageFor('products', [entry('1', 'winter-glove')], true, cursor)
      return pageFor(field, [])
    })
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
    expect(fetcher.mock.calls.length).toBeLessThanOrEqual(10)
  })

  it.each([{ data: {} }, { data: { products: { nodes: [] } } }])('rejects malformed connections instead of treating them as an empty catalog', async (payload) => {
    fetcher.mockResolvedValue(payload)
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
  })
})
