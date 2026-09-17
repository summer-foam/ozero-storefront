import { createEvent } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

type BeforeResponse = (event: ReturnType<typeof responseEvent>['event']) => void

function responseEvent(path: string, initial: Record<string, string> = {}) {
  const responseHeaders = new Map(Object.entries(initial).map(([name, value]) => [name.toLowerCase(), value]))
  const event = createEvent({ url: path, headers: { host: 'attacker.example' } } as never, {
    setHeader(name: string, value: string | number) { responseHeaders.set(name.toLowerCase(), String(value)) },
    getHeader(name: string) { return responseHeaders.get(name.toLowerCase()) },
    removeHeader(name: string) { responseHeaders.delete(name.toLowerCase()) },
  } as never)
  return { event, responseHeaders }
}

async function loadBeforeResponse(): Promise<BeforeResponse> {
  let plugin: ((nitro: { hooks: { hook(name: string, callback: BeforeResponse): void } }) => void) | undefined
  let beforeResponse: BeforeResponse | undefined
  vi.stubGlobal('defineNitroPlugin', (callback: typeof plugin) => {
    plugin = callback
    return callback
  })
  vi.resetModules()
  await import('../../../server/plugins/storefront-response')
  plugin?.({ hooks: { hook: (_name, callback) => { beforeResponse = callback } } })
  if (!beforeResponse) throw new Error('beforeResponse hook was not registered')
  return beforeResponse
}

afterEach(() => {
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

  it.each(['/', '/account', '/api/shopify/cart', '/missing-page'])('adds the browser baseline to %s responses', async (path) => {
    const beforeResponse = await loadBeforeResponse()
    const { event, responseHeaders } = responseEvent(path)
    beforeResponse(event)

    expect(responseHeaders.get('x-content-type-options')).toBe('nosniff')
    expect(responseHeaders.get('referrer-policy')).toMatch(/^(?:strict-origin-when-cross-origin|no-referrer)$/)
    expect(responseHeaders.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=(), usb=()')
    expect(responseHeaders.get('x-permitted-cross-domain-policies')).toBe('none')
    expect(responseHeaders.get('strict-transport-security')).toBe('max-age=31536000')
    expect(responseHeaders.get('content-security-policy-report-only')).toContain("frame-ancestors 'none'")
    expect(responseHeaders.has('x-frame-options')).toBe(false)
    expect(responseHeaders.has('cross-origin-opener-policy')).toBe(false)
    expect(responseHeaders.has('cross-origin-embedder-policy')).toBe(false)
    expect(responseHeaders.has('cross-origin-resource-policy')).toBe(false)
  })

  it('preserves stricter private cache and referrer policies', async () => {
    const beforeResponse = await loadBeforeResponse()
    const { event, responseHeaders } = responseEvent('/account', {
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    })
    beforeResponse(event)

    expect(responseHeaders.get('cache-control')).toBe('private, no-store')
    expect(responseHeaders.get('referrer-policy')).toBe('no-referrer')
  })

  it('does not derive policy sources from the request Host header', async () => {
    const beforeResponse = await loadBeforeResponse()
    const { event, responseHeaders } = responseEvent('/')
    beforeResponse(event)

    expect(responseHeaders.get('content-security-policy-report-only')).not.toContain('attacker.example')
  })
})
