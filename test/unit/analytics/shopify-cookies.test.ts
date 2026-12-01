import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyShopifyAttributionConsent, clearShopifyAttributionCookies } from '../../../services/analytics/shopify-cookies.client'

const storefrontRootDomain = 'ozero.com'
const permissions = { ready: true, analytics: true, marketing: false, saleOfData: false }

function stubBrowser(protocol = 'https:') {
  const writes: string[] = []
  vi.stubGlobal('document', {
    get cookie() { return '' },
    set cookie(value: string) { writes.push(value) },
  })
  vi.stubGlobal('window', { location: { hostname: 'www.ozero.com', protocol } })
  return writes
}

afterEach(() => vi.unstubAllGlobals())

describe('clearShopifyAttributionCookies', () => {
  it('expires both host-only and shared root-domain cookies on HTTPS', () => {
    const writes = stubBrowser()
    clearShopifyAttributionCookies({ storefrontRootDomain })

    expect(writes).toHaveLength(4)
    for (const name of ['_shopify_y', '_shopify_s']) {
      const expired = `${name}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`
      expect(writes).toContain(`${expired}; Secure`)
      expect(writes).toContain(`${expired}; Domain=.ozero.com; Secure`)
    }
  })

  it('omits Secure on HTTP', () => {
    const writes = stubBrowser('http:')
    clearShopifyAttributionCookies({ storefrontRootDomain })

    expect(writes).toHaveLength(4)
    expect(writes.every(write => !write.includes('Secure'))).toBe(true)
  })

  it.each(['evil.com', 'https://ozero.com'])('only expires host-only cookies for root %s', (root) => {
    const writes = stubBrowser()
    clearShopifyAttributionCookies({ storefrontRootDomain: root })

    expect(writes).toEqual([
      expect.stringMatching(/^_shopify_y=; (?!.*Domain=).*Max-Age=0/),
      expect.stringMatching(/^_shopify_s=; (?!.*Domain=).*Max-Age=0/),
    ])
  })

  it('does nothing in SSR without a document', () => {
    stubBrowser()
    vi.stubGlobal('document', undefined)

    expect(() => clearShopifyAttributionCookies({ storefrontRootDomain })).not.toThrow()
  })
})

describe('applyShopifyAttributionConsent', () => {
  it.each([true, false])('leaves cookies alone while permission is unknown (analytics=%s)', (analytics) => {
    const writes = stubBrowser()
    applyShopifyAttributionConsent({ ...permissions, ready: false, analytics }, { enabled: true, storefrontRootDomain })

    expect(writes).toEqual([])
  })

  it.each([true, false])('clears cookies when analytics is denied (enabled=%s)', (enabled) => {
    const writes = stubBrowser()
    applyShopifyAttributionConsent({ ...permissions, analytics: false }, { enabled, storefrontRootDomain })

    expect(writes).toHaveLength(4)
    expect(writes.every(write => write.includes('Max-Age=0'))).toBe(true)
  })

  it('writes attribution cookies with their usual lifetimes when enabled and allowed', () => {
    const writes = stubBrowser()
    applyShopifyAttributionConsent(permissions, { enabled: true, storefrontRootDomain })

    expect(writes).toEqual([
      expect.stringMatching(/^_shopify_y=[^;]+; Path=\/; Max-Age=31536000; SameSite=Lax; Domain=\.ozero\.com; Secure$/),
      expect.stringMatching(/^_shopify_s=[^;]+; Path=\/; Max-Age=1800; SameSite=Lax; Domain=\.ozero\.com; Secure$/),
    ])
  })

  it('leaves cookies alone when analytics is allowed and the integration is disabled', () => {
    const writes = stubBrowser()
    applyShopifyAttributionConsent(permissions, { enabled: false, storefrontRootDomain })

    expect(writes).toEqual([])
  })
})
