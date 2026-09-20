import { createServer, type Server } from 'node:http'
import { createApp, toNodeListener } from 'h3'
import { http, HttpResponse, passthrough } from 'msw'
import { server as mockServer } from '../../msw/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TURNSTILE_SITEVERIFY_URL } from '../../../server/utils/security/turnstile'

const mocks = vi.hoisted(() => ({
  config: {
    public: { siteUrl: 'https://www.ozero.com' },
    security: { rateLimitKey: 'test-only-private-hmac-key', trustedClientIpHeader: 'cf-connecting-ip' },
    guestOrderCaptchaProvider: 'none',
    turnstileManagedSecret: '',
    turnstileHostnames: 'www.ozero.com',
    shopify: { storeDomain: 'test.myshopify.com', adminApiToken: 'server-secret' },
  },
  request: vi.fn(),
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => mocks.config }))
vi.mock('../../../server/utils/shopify/admin', () => ({ createShopifyAdminClient: () => ({ request: mocks.request }) }))
let handler: Awaited<typeof import('../../../server/api/shopify/orders/track.post')>['default']

describe('guest lookup HTTP endpoint', () => {
  let server: Server
  let url: string
  let ipSequence = 0
  const globalErrorHandler = vi.fn()
  async function start(routeHandler = handler) {
    const app = createApp({ onError: globalErrorHandler }); app.use('/api/shopify/orders/track', routeHandler)
    server = createServer(toNodeListener(app))
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    url = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/shopify/orders/track`
    mockServer.use(http.post(url, () => passthrough()))
  }
  async function stop() {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
  beforeEach(async () => {
    vi.resetModules()
    handler = (await import('../../../server/api/shopify/orders/track.post')).default
    mocks.config.guestOrderCaptchaProvider = 'none'
    mocks.config.turnstileManagedSecret = ''
    mocks.config.turnstileHostnames = 'www.ozero.com'
    mocks.config.security.rateLimitKey = 'test-only-private-hmac-key'
    mocks.config.security.trustedClientIpHeader = 'cf-connecting-ip'
    mocks.request.mockReset().mockResolvedValue({ orders: { nodes: [], pageInfo: { hasNextPage: false } } })
    globalErrorHandler.mockReset()
    await start()
  })
  afterEach(stop)
  const body = { orderNumber: '1001', email: 'route@example.com' }
  const post = (target: string, input: unknown = body, headers: Record<string, string> = {}, raw = false) => {
    ipSequence += 1
    return fetch(target, {
      method: 'POST',
      headers: {
        'content-type': 'application/json', origin: 'https://www.ozero.com', 'sec-fetch-site': 'same-origin',
        'cf-connecting-ip': `198.51.100.${ipSequence}`, ...headers,
      },
      body: raw ? String(input) : JSON.stringify(input),
    })
  }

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
  it('verifies the managed guest-order action before reading Shopify', async () => {
    mocks.config.guestOrderCaptchaProvider = 'turnstile'
    mocks.config.turnstileManagedSecret = 'managed-guest-secret'
    let verifications = 0
    mockServer.use(http.post(TURNSTILE_SITEVERIFY_URL, async ({ request }) => {
      verifications++
      expect(mocks.request).not.toHaveBeenCalled()
      const form = new URLSearchParams(await request.text())
      expect(form.get('secret')).toBe('managed-guest-secret')
      expect(form.get('response')).toBe('guest-token')
      return HttpResponse.json({ success: true, action: 'guest_order_lookup', hostname: 'www.ozero.com' })
    }))

    const response = await post(url, { ...body, captchaToken: 'guest-token' })

    expect(response.status).toBe(404)
    expect(verifications).toBe(1)
    expect(mocks.request).toHaveBeenCalledTimes(1)
  })
  it('requires fresh CAPTCHA for checkout ID lookups too', async () => {
    mocks.config.guestOrderCaptchaProvider = 'turnstile'
    mocks.config.turnstileManagedSecret = 'managed-guest-secret'
    const response = await post(url, { orderNumber: '', orderId: 'gid://shopify/Order/1', email: 'receipt@example.com' })
    expect(response.status).toBe(403)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('rejects cross-origin and malformed input before reading Shopify', async () => {
    expect((await post(url, body, { origin: 'https://evil.test' })).status).toBe(403)
    expect((await post(url, { orderNumber: '1001' })).status).toBe(400)
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('rejects missing Origin, cross-site metadata, and non-JSON before reading Shopify', async () => {
    const missingOrigin = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', 'cf-connecting-ip': '198.51.100.210' },
      body: JSON.stringify(body),
    })
    expect(missingOrigin.status).toBe(403)
    expect((await post(url, body, { 'sec-fetch-site': 'cross-site' })).status).toBe(403)
    expect((await post(url, body, { 'content-type': 'text/plain' })).status).toBe(415)
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('enforces the 4,096-byte limit using actual UTF-8 bytes before Shopify', async () => {
    const serialized = JSON.stringify({ ...body, padding: '雪'.repeat(1_360) })
    expect(serialized.length).toBeLessThan(4_096)
    expect(Buffer.byteLength(serialized)).toBeGreaterThan(4_096)
    expect((await post(url, serialized, {}, true)).status).toBe(413)
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('checks the envelope before missing-key failure and then fails closed for a valid envelope', async () => {
    mocks.config.security.rateLimitKey = ''
    const invalid = await post(url, body, { 'content-type': 'text/plain' })
    expect(invalid.status).toBe(415)
    expect(invalid.headers.get('cache-control')).toContain('no-store')
    const valid = await post(url)
    expect(valid.status).toBe(503)
    expect(valid.headers.get('cache-control')).toContain('no-store')
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('limits guest lookups to 10 attempts per IP with an accurate Retry-After', async () => {
    for (let count = 0; count < 10; count += 1) {
      expect((await post(url, '{}', { 'cf-connecting-ip': '192.0.2.10' }, true)).status).toBe(400)
    }
    const denied = await post(url, '{}', { 'cf-connecting-ip': '192.0.2.10' }, true)
    expect(denied.status).toBe(429)
    expect(denied.headers.get('retry-after')).toBe('900')
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('shares the five-attempt business limit across normalized email spellings before CAPTCHA or Shopify', async () => {
    mocks.config.guestOrderCaptchaProvider = 'turnstile'
    for (let count = 0; count < 5; count += 1) {
      const email = count % 2 ? ' Route@Example.com ' : 'route@example.com'
      expect((await post(url, { ...body, email }, { 'cf-connecting-ip': `203.0.113.${count + 80}` })).status).toBe(503)
    }
    const denied = await post(url, { ...body, email: ' ROUTE@example.COM ' }, { 'cf-connecting-ip': '203.0.113.90' })
    expect(denied.status).toBe(429)
    expect(denied.headers.get('retry-after')).toBe('900')
    expect((await post(url, { ...body, email: 'other@example.com' }, { 'cf-connecting-ip': '203.0.113.91' })).status).toBe(503)
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('fails closed when Turnstile is configured without its secret', async () => {
    mocks.config.guestOrderCaptchaProvider = 'turnstile'
    expect((await post(url, { ...body, captchaToken: 'fake' })).status).toBe(503)
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('fails closed before Shopify when the CAPTCHA provider is blank', async () => {
    mocks.config.guestOrderCaptchaProvider = ''
    expect((await post(url)).status).toBe(503)
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('maps an oversized Turnstile token to the uniform forbidden response before Shopify', async () => {
    mocks.config.guestOrderCaptchaProvider = 'turnstile'
    mocks.config.turnstileManagedSecret = 'managed-guest-secret'
    expect((await post(url, { ...body, captchaToken: 'x'.repeat(2_049) })).status).toBe(403)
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
  it('enforces the 120-per-minute global limit across distinct trusted IPs before Shopify', async () => {
    await stop()
    vi.resetModules()
    const now = vi.spyOn(Date, 'now').mockReturnValue(0)
    try {
      const freshHandler = (await import('../../../server/api/shopify/orders/track.post')).default
      await start(freshHandler)
      for (let count = 0; count < 120; count += 1) {
        const address = `2001:db8::${count + 1}`
        expect((await post(url, '{}', { 'cf-connecting-ip': address }, true)).status).toBe(400)
      }
      const denied = await post(url, '{}', { 'cf-connecting-ip': '2001:db8::ffff' }, true)
      expect(denied.status).toBe(429)
      expect(denied.headers.get('retry-after')).toBe('60')
      expect(mocks.request).not.toHaveBeenCalled()
    } finally {
      now.mockRestore()
    }
  })
})
