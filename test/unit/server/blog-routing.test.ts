import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createError } from 'h3'

const state = vi.hoisted(() => ({ enabled: true }))
const fetchPage = vi.hoisted(() => vi.fn())
const createClient = vi.hoisted(() => vi.fn(() => ({})))
vi.mock('~~/config/blog', async (original) => ({
  ...await original<typeof import('../../../config/blog')>(),
  get BLOG_ENABLED() { return state.enabled },
}))
vi.mock('~~/services/shopify/blog', () => ({ fetchBlogPage: fetchPage }))
vi.mock('~~/services/shopify/storefront.client', async (original) => ({
  ...await original<typeof import('../../../services/shopify/storefront.client')>(),
  createConfiguredStorefrontGraphqlClient: createClient,
}))

vi.stubGlobal('defineSitemapEventHandler', (handler: unknown) => handler)
vi.stubGlobal('setResponseHeader', vi.fn())
vi.stubGlobal('createError', createError)
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => ({ blogHandle: 'journal', shopify: {}, public: { blogPreview: true } }) }))
const { default: handler } = await import('../../../server/api/__sitemap__/blog')
const run = () => handler({} as Parameters<typeof handler>[0])
const page = (slugs: string[], next: string | null = null) => ({
  posts: slugs.map(slug => ({ slug })),
  pageInfo: { hasNextPage: next !== null, endCursor: next },
})

describe('English blog sitemap', () => {
  beforeEach(() => {
    state.enabled = true
    fetchPage.mockReset()
    createClient.mockClear()
  })

  it('omits even dev preview content while publication is disabled', async () => {
    state.enabled = false
    expect(await run()).toEqual([])
    expect(createClient).not.toHaveBeenCalled()
  })

  it('traverses empty filtered pages, deduplicates and emits only English URLs without lastmod', async () => {
    fetchPage.mockResolvedValueOnce(page(['first'], 'a'))
      .mockResolvedValueOnce(page([], 'b'))
      .mockResolvedValueOnce(page(['first', 'last']))
    expect(await run()).toEqual([
      { loc: '/blog/first', _i18nTransform: false, _sitemap: 'en-US' },
      { loc: '/blog/last', _i18nTransform: false, _sitemap: 'en-US' },
    ])
    expect(fetchPage.mock.calls.map(call => call[2])).toEqual([{ after: undefined }, { after: 'a' }, { after: 'b' }])
  })

  it('fails closed on upstream errors, cycles and absent cursors', async () => {
    fetchPage.mockRejectedValueOnce(new Error('private upstream detail'))
    await expect(run()).rejects.toMatchObject({ statusCode: 502, statusMessage: 'Blog sitemap is temporarily unavailable' })
    fetchPage.mockResolvedValue(page(['first'], 'a'))
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
    fetchPage.mockResolvedValue({ posts: [], pageInfo: { hasNextPage: true, endCursor: null } })
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
  })

  it('bounds endless unique pagination and returns no partial sitemap', async () => {
    fetchPage.mockImplementation(async () => page([], String(fetchPage.mock.calls.length)))
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
    expect(fetchPage).toHaveBeenCalledTimes(1000)
  })

  it('reports missing configuration as 503', async () => {
    const { ShopifyConfigurationError } = await import('../../../services/shopify/storefront.client')
    createClient.mockImplementationOnce(() => { throw new ShopifyConfigurationError('missing token') })
    await expect(run()).rejects.toMatchObject({ statusCode: 503 })
  })
})
