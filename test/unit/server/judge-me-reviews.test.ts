import { createEvent } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../../../server/api/judge-me/reviews.get'

const token = 'private-token+with&reserved=characters'
const productId = 'gid://shopify/Product/8797993369735'
let upstreamFailure: { path: string, status: number } | undefined

function event() {
  const headers = new Map<string, unknown>()
  return createEvent({
    url: `/api/judge-me/reviews?${new URLSearchParams({ productId, pageIndex: '0', pageSize: '6' })}`,
    headers: {},
  } as Parameters<typeof createEvent>[0], {
    getHeader: (name: string) => headers.get(name),
    setHeader: (name: string, value: unknown) => headers.set(name, value),
  } as unknown as Parameters<typeof createEvent>[1])
}

beforeEach(() => {
  vi.stubEnv('NUXT_SHOPIFY_STORE_DOMAIN', 'https://ozero-store.myshopify.com')
  vi.stubEnv('NUXT_JUDGEME_SHOP_DOMAIN', 'original123.myshopify.com')
  vi.stubEnv('NUXT_JUDGEME_API_TOKEN', token)
  upstreamFailure = undefined
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input)
    if (upstreamFailure?.path === url.pathname) {
      return Response.json({ error: `Private upstream detail: ${token}` }, { status: upstreamFailure.status })
    }
    // Judge.me requires api_token and shop_domain on every request.
    if (url.searchParams.get('api_token') !== token || url.searchParams.get('shop_domain') !== 'original123.myshopify.com') {
      return Response.json({ error: 'Failed to authenticate' }, { status: 401 })
    }
    if (url.pathname === '/api/v1/products/-1' && url.searchParams.get('external_id') === '8797993369735') {
      return Response.json({ product: { id: 88 } })
    }
    if (url.searchParams.get('product_id') !== '88' || url.searchParams.get('published') !== 'true') {
      return Response.json({ error: 'Invalid product filter' }, { status: 400 })
    }
    if (url.pathname === '/api/v1/reviews/count') {
      return Response.json({ count: url.searchParams.get('rating') === '5' ? 1 : 0 })
    }
    return Response.json({ current_page: 1, per_page: 6, total: 1, reviews: [
      { id: 42, product_external_id: '8797993369735', rating: 5, body: 'Warm gloves', reviewer: { name: 'Ada' } },
    ] })
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('Judge.me reviews route', () => {
  it('loads the requested product and rating distribution using authenticated upstream requests', async () => {
    const request = event()
    const result = await handler(request)
    expect(result).toMatchObject({
      rating: { average: 5, count: 1 }, totalCount: 1, pageSize: 6,
      reviews: [{ id: '42', body: 'Warm gloves', author: 'Ada' }],
    })
    expect(result.distribution[0]).toEqual({ stars: 5, count: 1, percentage: 100 })
    expect(JSON.stringify(result)).not.toContain(token)
    expect(request.node.res.getHeader('cache-control')).toBe('public, max-age=60, s-maxage=300')
  })

  it.each([
    ['/api/v1/products/-1', 401],
    ['/api/v1/products/-1', 403],
    ['/api/v1/reviews', 401],
    ['/api/v1/reviews/count', 403],
  ])('identifies rejected credentials at %s (HTTP %s) without leaking upstream details', async (path, status) => {
    upstreamFailure = { path, status }
    const request = event()
    const error = await handler(request).catch(error => error)
    expect(error).toMatchObject({ statusCode: 503, statusMessage: 'Judge.me reviews are not configured correctly' })
    expect(String(error)).not.toContain(token)
    expect(JSON.stringify(error)).not.toContain('Private upstream detail')
    expect(request.node.res.getHeader('cache-control')).toBeUndefined()
  })

  it('preserves 502 for an upstream outage', async () => {
    upstreamFailure = { path: '/api/v1/products/-1', status: 500 }
    await expect(handler(event())).rejects.toMatchObject({ statusCode: 502, statusMessage: 'Judge.me reviews are temporarily unavailable' })
  })

  it('sanitizes network errors that include a credential-bearing URL', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { throw new Error(`Fetch failed: ${url}`) }))
    const error = await handler(event()).catch(error => error)
    expect(error).toMatchObject({ statusCode: 502 })
    expect(JSON.stringify(error)).not.toContain('api_token')
    expect(String(error)).not.toContain(token)
  })
})
