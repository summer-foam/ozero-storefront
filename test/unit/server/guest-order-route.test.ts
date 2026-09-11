import { createServer, type Server } from 'node:http'
import { createApp, toNodeListener } from 'h3'
import { http, passthrough } from 'msw'
import { server as mockServer } from '../../msw/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  config: { public: { siteUrl: 'https://www.ozero.com' }, guestOrderCaptchaProvider: 'none', shopify: { storeDomain: 'test.myshopify.com', adminApiToken: 'server-secret' } },
  request: vi.fn(),
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => mocks.config }))
vi.mock('../../../server/utils/shopify/admin', () => ({ createShopifyAdminClient: () => ({ request: mocks.request }) }))
import handler from '../../../server/api/shopify/orders/track.post'

describe('guest lookup HTTP endpoint', () => {
  let server: Server
  let url: string
  const globalErrorHandler = vi.fn()
  beforeEach(async () => {
    mocks.config.guestOrderCaptchaProvider = 'none'
    mocks.request.mockReset().mockResolvedValue({ orders: { nodes: [], pageInfo: { hasNextPage: false } } })
    globalErrorHandler.mockReset()
    const app = createApp({ onError: globalErrorHandler }); app.use('/api/shopify/orders/track', handler)
    server = createServer(toNodeListener(app))
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    url = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/shopify/orders/track`
    mockServer.use(http.post(url, () => passthrough()))
  })
  afterEach(async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())) })
  const body = { orderNumber: '1001', email: 'route@example.com' }
  const post = (url: string, input: unknown = body, headers = {}) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://www.ozero.com', ...headers }, body: JSON.stringify(input) })

  it('returns a private uniform failure and does not leak the submitted email', async () => {
    const response = await post(url)
    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(await response.text()).not.toContain(body.email)
    // Nuxt's global renderer replaces no-store on thrown 404s.
    expect(globalErrorHandler).not.toHaveBeenCalled()
  })
  it('rejects cross-origin and malformed input before reading Shopify', async () => {
    expect((await post(url, body, { origin: 'https://evil.test' })).status).toBe(403)
    expect((await post(url, { orderNumber: '1001' })).status).toBe(400)
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('fails closed when CAPTCHA is configured without an installed verifier', async () => {
    mocks.config.guestOrderCaptchaProvider = 'turnstile'
    expect((await post(url, { ...body, captchaToken: 'fake' })).status).toBe(503)
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('sanitizes upstream failures', async () => {
    mocks.request.mockRejectedValue(new Error('server-secret: route@example.com'))
    const response = await post(url)
    expect(response.status).toBe(502)
    const text = await response.text()
    expect(text).not.toContain('server-secret')
    expect(text).not.toContain(body.email)
  })
})
