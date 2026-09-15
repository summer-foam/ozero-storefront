import { createError } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listProductSlugs } from '../../../services/mock/product.mock'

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
const product = (id: string, handle: string, date = updatedAt) => ({ id, handle, updatedAt: date })
const page = (nodes: ReturnType<typeof product>[], hasNextPage = false, endCursor: string | null = null) => ({
  data: { products: { nodes, pageInfo: { hasNextPage, endCursor } } },
})

describe('product sitemap source', () => {
  let config: { public: { useMock: boolean | string }; shopify: Record<string, string> }
  let fetcher: ReturnType<typeof vi.fn>

  beforeEach(() => {
    config = {
      public: { useMock: false },
      shopify: {
        storeDomain: 'sitemap-test.myshopify.com',
        storefrontPrivateToken: 'private-test-token',
        storefrontApiVersion: '2026-07',
      },
    }
    fetcher = vi.fn().mockResolvedValue(page([]))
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

  it('reads every page in each market and connects translated handles by product ID', async () => {
    fetcher.mockImplementation(async (_url, { body }) => {
      expect(body.variables.first).toBe(250)
      if (body.variables.country === 'US') {
        expect(body.variables.language).toBe('EN')
        return body.variables.after === 'us-next'
          ? page([product('2', 'sold-out-glove'), product('1', 'winter-glove')])
          : page([product('1', 'winter-glove')], true, 'us-next')
      }
      expect(body.variables).toMatchObject({ country: 'JP', language: 'JA' })
      return page([product('1', 'fuyu-glove')])
    })

    const urls = await run()
    expect(urls).toEqual(expect.arrayContaining([
      expect.objectContaining({ loc: '/product/winter-glove', lastmod: '2026-09-08T10:00:00.000Z' }),
      expect.objectContaining({ loc: '/product/sold-out-glove' }),
      expect.objectContaining({ loc: '/ja/product/fuyu-glove' }),
    ]))
    expect(urls).toHaveLength(3)
    const alternatives = [
      { hreflang: 'en-US', href: '/product/winter-glove' },
      { hreflang: 'ja-JP', href: '/ja/product/fuyu-glove' },
      { hreflang: 'x-default', href: '/product/winter-glove' },
    ]
    expect(urls?.find(url => url.loc === '/product/winter-glove')?.alternatives).toEqual(alternatives)
    expect(urls?.find(url => url.loc === '/ja/product/fuyu-glove')?.alternatives).toEqual(alternatives)
    expect(urls?.find(url => url.loc === '/product/sold-out-glove')?.alternatives).toEqual([
      { hreflang: 'en-US', href: '/product/sold-out-glove' },
      { hreflang: 'x-default', href: '/product/sold-out-glove' },
    ])
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(fetcher.mock.calls[0]?.[1].headers['Shopify-Storefront-Private-Token']).toBe('private-test-token')
  })

  it('keeps a legitimately empty Shopify catalog empty, including string false runtime overrides', async () => {
    config.public.useMock = 'false'
    expect(await run()).toEqual([])
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('keeps mock products available without Shopify credentials or requests', async () => {
    config.public.useMock = true
    config.shopify = {}
    const urls = await run()
    expect(urls?.map(url => url.loc)).toEqual(listProductSlugs().map(slug => `/product/${slug}`))
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('omits invalid handles and invalid dates without generating broken product links', async () => {
    fetcher.mockImplementation(async (_url, { body }) => body.variables.country === 'US'
      ? page([product('1', '../admin'), product('2', ''), product('3', 'valid-glove', 'bad-date')])
      : page([]))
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
      ...page([product('1', 'partial-glove')]),
      errors: [{ message: 'sensitive upstream details' }],
    })
    await expect(run()).rejects.toMatchObject({
      statusCode: 502,
      statusMessage: 'Shopify product sitemap is temporarily unavailable',
    })
  })

  it('rejects a failed later page instead of returning a truncated sitemap', async () => {
    fetcher.mockImplementation(async (_url, { body }) => {
      if (body.variables.after) throw new Error('upstream timeout')
      return page([product('1', 'winter-glove')], true, 'next')
    })
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
  })

  it.each([null, 'same-cursor'])('rejects missing or repeated continuation cursors (%s)', async (cursor) => {
    fetcher.mockResolvedValue(page([product('1', 'winter-glove')], true, cursor))
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
    expect(fetcher.mock.calls.length).toBeLessThanOrEqual(4)
  })

  it.each([{ data: {} }, { data: { products: { nodes: [] } } }])('rejects malformed connections instead of treating them as an empty catalog', async (payload) => {
    fetcher.mockResolvedValue(payload)
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
  })
})
