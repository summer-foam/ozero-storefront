import { createServer, request as httpRequest } from 'node:http'
import {
  createApp,
  createError,
  defineEventHandler,
  send,
  sendRedirect,
  setCookie,
  setResponseHeader,
  setResponseStatus,
  toNodeListener,
} from 'h3'
import { bypass } from 'msw'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import merchantEmbedding from '../../../server/middleware/merchant-embedding'
import { storefrontResponseHeaders } from '../../../utils/storefront-seo'

const runtime = vi.hoisted(() => ({
  shopify: { storeDomain: 'ozero.myshopify.com', checkoutAllowedHosts: 'checkout.ozero.com' },
  public: {
    siteUrl: 'https://ozero.cc', useMock: false,
    analytics: { enabled: false, environment: 'off', gtmId: '', allowedHosts: '' },
    shopifyPrivacy: { checkoutRootDomain: 'checkout.ozero.com', storefrontRootDomain: 'ozero.cc' },
  },
}))

vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => runtime }))

type RuntimeHook = (...args: unknown[]) => void | Promise<void>

async function startResponseApp(): Promise<{
  request(path: string, init?: RequestInit): Promise<Response>
  requestSetCookies(path: string, headers?: Record<string, string>): Promise<string[]>
  close(): Promise<void>
}> {
  vi.stubGlobal('defineNitroPlugin', <T>(callback: T) => callback)
  vi.resetModules()
  const plugin = (await import('../../../server/plugins/storefront-response')).default as (nitro: {
    hooks: { hook(name: string, callback: RuntimeHook): void }
  }) => void
  const registered = new Map<string, RuntimeHook[]>()
  const hooks = {
    hook(name: string, callback: RuntimeHook) {
      registered.set(name, [...(registered.get(name) ?? []), callback])
    },
    async call(name: string, ...args: unknown[]) {
      for (const callback of registered.get(name) ?? []) await callback(...args)
    },
  }
  plugin({ hooks })

  const app = createApp({
    onRequest: event => hooks.call('request', event),
    onBeforeResponse: (event, response) => hooks.call('beforeResponse', event, response),
    onError: (error, event) => {
      setResponseStatus(event, (error as { statusCode?: number }).statusCode ?? 500)
      return send(event, 'error')
    },
  })
  app.use(merchantEmbedding)
  app.use('/direct', defineEventHandler(event => send(event, 'direct')))
  app.use('/with-cookie', defineEventHandler((event) => {
    setCookie(event, 'other_cookie', 'kept', { path: '/' })
    return 'ok'
  }))
  app.use('/api/direct', defineEventHandler(event => send(event, 'api')))
  app.use('/redirect', defineEventHandler(event => sendRedirect(event, '/target', 307)))
  app.use('/account/direct', defineEventHandler((event) => {
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
    return send(event, 'private')
  }))
  app.use('/account.md', defineEventHandler((event) => {
    setResponseHeader(event, 'Cache-Control', 'public, max-age=300')
    return '# Private account'
  }))
  app.use('/product/glove.md', defineEventHandler((event) => {
    setResponseHeader(event, 'Cache-Control', 'public, max-age=300')
    return '# Public product'
  }))
  app.use('/shopify/account-requests', defineEventHandler(() => 'merchant'))
  app.use('/error', defineEventHandler(() => { throw createError({ statusCode: 500, statusMessage: 'Injected error' }) }))

  const server = createServer(toNodeListener(app))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const port = (server.address() as { port: number }).port
  const base = `http://127.0.0.1:${port}`
  return {
    request: (path, init) => fetch(bypass(`${base}${path}`, init)),
    requestSetCookies: (path, headers = {}) => new Promise((resolve, reject) => {
      const req = httpRequest({ hostname: '127.0.0.1', port, path, method: 'GET', headers }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.headers['set-cookie'] ?? []))
      })
      req.on('error', reject)
      req.end()
    }),
    close: () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  }
}

const REPORT_ONLY_CSP = "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://cdn.shopify.com; style-src 'self' 'unsafe-inline'; connect-src 'self' https://challenges.cloudflare.com https://ozero.myshopify.com https://checkout.ozero.com https://ozero.cc; img-src 'self' data: blob: https://cdn.shopify.com https://images.unsplash.com; media-src 'self' blob: https://cdn.shopify.com; font-src 'self' data:; frame-src 'self' https://challenges.cloudflare.com https://ozero.myshopify.com https://checkout.ozero.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com; worker-src 'self' blob:;"
const MERCHANT_REPORT_ONLY_CSP = REPORT_ONLY_CSP.replace("frame-ancestors 'none';", 'frame-ancestors https://ozero.myshopify.com https://admin.shopify.com;')

function expectBaseline(response: Response, csp = REPORT_ONLY_CSP) {
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
  expect(response.headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=(), usb=()')
  expect(response.headers.get('x-permitted-cross-domain-policies')).toBe('none')
  expect(response.headers.get('strict-transport-security')).toBe('max-age=31536000')
  expect(response.headers.get('content-security-policy-report-only')).toBe(csp)
}

let responseApp: Awaited<ReturnType<typeof startResponseApp>>

beforeAll(async () => { responseApp = await startResponseApp() })

afterAll(async () => {
  await responseApp.close()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('storefront representation response policy', () => {
  it.each(['/cart', '/cart.md', '/ko/cart.md', '/ja/account/index.md', '/ko/checkout/return.md'])('keeps %s private in every representation', (path) => {
    expect(storefrontResponseHeaders(path)).toEqual({
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    })
  })
  it.each(['/ko', '/ko.md', '/ja/index.md', '/ko/product/glove.md'])('keeps preview %s out of indexes', (path) => {
    expect(storefrontResponseHeaders(path)).toEqual({ 'X-Robots-Tag': 'noindex, follow' })
  })
  it.each(['/', '/index.md', '/product/glove.md', '/api/shopify/cart'])('preserves the existing public/API policy for %s', (path) => {
    expect(storefrontResponseHeaders(path)).toEqual({})
  })

  it.each([
    ['/direct', 200],
    ['/api/direct', 200],
    ['/missing-page', 404],
    ['/error', 500],
  ] as const)('adds the browser baseline before direct/error handling for %s', async (path, status) => {
    const response = await responseApp.request(path)
    expect(response.status).toBe(status)
    expectBaseline(response)
  })

  it('adds the baseline before sendRedirect finalizes the response', async () => {
    const response = await responseApp.request('/redirect', { redirect: 'manual' })
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe('/target')
    expectBaseline(response)
  })

  it('allows later private direct-send overrides to win', async () => {
    const response = await responseApp.request('/account/direct')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    expect(response.headers.get('content-security-policy-report-only')).toBe(REPORT_ONLY_CSP)
  })

  it('restores private caching after a Markdown handler weakens it', async () => {
    const response = await responseApp.request('/account.md')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(response.headers.get('content-security-policy-report-only')).toBe(REPORT_ONLY_CSP)
  })

  it('does not make public Markdown private during final enforcement', async () => {
    const response = await responseApp.request('/product/glove.md')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('public, max-age=300')
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
    expect(response.headers.get('content-security-policy-report-only')).toBe(REPORT_ONLY_CSP)
  })

  it('allows merchant framing to replace the early policy exactly once', async () => {
    const response = await responseApp.request('/shopify/account-requests')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-security-policy-report-only')).toBe(MERCHANT_REPORT_ONLY_CSP)
    expect(response.headers.get('content-security-policy')).toBe('frame-ancestors https://ozero.myshopify.com https://admin.shopify.com;')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.has('x-frame-options')).toBe(false)
  })

  it('does not emit axwrt cookie when analytics is disabled', async () => {
    const cookies = await responseApp.requestSetCookies('/with-cookie', {
      host: 'ozero.cc',
      cookie: '_axwrt=550e8400-e29b-41d4-a716-446655440000',
    })
    expect(cookies.filter(c => c.startsWith('axwrt='))).toEqual([])
    expect(cookies.some(c => c.startsWith('other_cookie=kept'))).toBe(true)
  })

  it('emits axwrt cookie exactly once across request and beforeResponse hooks without clobbering other cookies when analytics is enabled', async () => {
    const originalAnalytics = { ...runtime.public.analytics }
    runtime.public.analytics = {
      enabled: true,
      environment: 'test',
      gtmId: 'GTM-TEST01',
      allowedHosts: 'ozero.cc',
    }
    try {
      const cookies = await responseApp.requestSetCookies('/with-cookie', {
        host: 'ozero.cc',
        cookie: '_axwrt=550e8400-e29b-41d4-a716-446655440000',
      })
      const axwrtCookies = cookies.filter(c => c.startsWith('axwrt='))
      expect(axwrtCookies).toHaveLength(1)
      expect(axwrtCookies[0]).toMatch(/^axwrt=550e8400-e29b-41d4-a716-446655440000; Expires=[^;]+; Max-Age=31536000; Domain=\.ozero\.cc; Path=\/; SameSite=Lax; Secure$/)
      expect(axwrtCookies[0]).not.toMatch(/HttpOnly/i)
      expect(cookies.some(c => c.startsWith('other_cookie=kept'))).toBe(true)
    }
    finally {
      runtime.public.analytics = originalAnalytics
    }
  })
})
