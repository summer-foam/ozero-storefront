import { createEvent, setResponseHeader } from 'h3'
import { describe, expect, it, vi } from 'vitest'
import merchantEmbedding, { merchantFramePolicy } from '../../../server/middleware/merchant-embedding'

const runtime = vi.hoisted(() => ({
  shopify: { storeDomain: 'ozero.myshopify.com', checkoutAllowedHosts: 'checkout.ozero.com' },
  public: {
    siteUrl: 'https://ozero.cc', useMock: false,
    analytics: { enabled: false, environment: 'off', gtmId: '', allowedHosts: '' },
    shopifyPrivacy: { checkoutRootDomain: 'checkout.ozero.com', storefrontRootDomain: 'ozero.cc' },
  },
}))

vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => runtime }))

function responseEvent(path: string) {
  const responseHeaders = new Map<string, string>()
  const event = createEvent({ url: path, headers: { host: 'attacker.example' } } as never, {
    setHeader(name: string, value: string | number) { responseHeaders.set(name.toLowerCase(), String(value)) },
    getHeader(name: string) { return responseHeaders.get(name.toLowerCase()) },
    removeHeader(name: string) { responseHeaders.delete(name.toLowerCase()) },
  } as never)
  return { event, responseHeaders }
}

describe('Shopify merchant frame policy', () => {
  it('allows only the configured shop and Shopify admin', () => {
    expect(merchantFramePolicy('ozero.myshopify.com')).toBe('frame-ancestors https://ozero.myshopify.com https://admin.shopify.com;')
  })
  it.each(['', 'https://evil.example', 'ozero.myshopify.com.evil.example', "ozero.myshopify.com; frame-ancestors *"] )('fails closed for invalid configuration %s', value => {
    expect(merchantFramePolicy(value)).toBe("frame-ancestors 'none';")
  })

  it('uses the exact merchant ancestors in enforced and report-only framing policy', () => {
    const { event, responseHeaders } = responseEvent('/shopify/account-requests')
    setResponseHeader(event, 'Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; object-src 'none';")
    setResponseHeader(event, 'X-Frame-Options', 'DENY')

    merchantEmbedding(event)

    const ancestors = 'frame-ancestors https://ozero.myshopify.com https://admin.shopify.com;'
    expect(responseHeaders.get('content-security-policy')).toContain(ancestors)
    expect(responseHeaders.get('content-security-policy')).not.toContain("frame-ancestors 'none'")
    expect(responseHeaders.get('content-security-policy-report-only')).toContain(ancestors)
    expect(responseHeaders.get('content-security-policy-report-only')).toContain("default-src 'self'")
    expect(responseHeaders.has('x-frame-options')).toBe(false)
    expect(responseHeaders.get('cache-control')).toBe('private, no-store')
    expect(responseHeaders.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(responseHeaders.get('referrer-policy')).toBe('no-referrer')
  })
})
