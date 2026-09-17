import { describe, expect, it } from 'vitest'
import {
  buildBrowserSecurityHeaders,
  replaceCspDirective,
  securityHeaderConfigFromRuntime,
} from '../../../server/utils/security/headers'

function directives(policy: string): Map<string, string[]> {
  return new Map(policy.split(';').map((part) => {
    const [name = '', ...sources] = part.trim().split(/\s+/)
    return [name, sources]
  }).filter(([name]) => name))
}

const runtime = {
  shopify: {
    storeDomain: 'ozero-store.myshopify.com',
    checkoutAllowedHosts: 'checkout.ozero.com, checkout-alt.ozero.com',
  },
  public: {
    siteUrl: 'https://ozero.cc',
    useMock: false,
    analytics: {
      enabled: true,
      environment: 'test',
      gtmId: 'GTM-ABC123',
      allowedHosts: 'ozero.cc',
      debug: false,
    },
    shopifyPrivacy: {
      checkoutRootDomain: 'checkout.ozero.com',
      storefrontRootDomain: 'ozero.cc',
    },
  },
}

describe('browser security headers', () => {
  it('emits the enforced baseline and HTTPS-only HSTS without broad isolation headers', () => {
    const headers = buildBrowserSecurityHeaders(securityHeaderConfigFromRuntime(runtime))

    expect(headers).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), usb=()',
      'X-Permitted-Cross-Domain-Policies': 'none',
      'Strict-Transport-Security': 'max-age=31536000',
    })
    expect(headers).not.toHaveProperty('X-Frame-Options')
    expect(headers).not.toHaveProperty('Cross-Origin-Opener-Policy')
    expect(headers).not.toHaveProperty('Cross-Origin-Embedder-Policy')
    expect(headers).not.toHaveProperty('Cross-Origin-Resource-Policy')
  })

  it('omits HSTS when the configured deployment URL is HTTP or invalid', () => {
    for (const siteUrl of ['http://localhost:3000', 'not a deployment URL', 'https://ozero.cc/path', 'https://ozero.cc/?host=attacker.example']) {
      const headers = buildBrowserSecurityHeaders({
        ...securityHeaderConfigFromRuntime(runtime),
        siteUrl,
      })
      expect(headers).not.toHaveProperty('Strict-Transport-Security')
    }
  })

  it('composes report-only CSP for Nuxt, Turnstile, Shopify, media, fonts, and workers', () => {
    const headers = buildBrowserSecurityHeaders(securityHeaderConfigFromRuntime(runtime))
    const policy = headers['Content-Security-Policy-Report-Only']!
    const csp = directives(policy)

    expect(csp.get('default-src')).toEqual(["'self'"])
    expect(csp.get('base-uri')).toEqual(["'self'"])
    expect(csp.get('object-src')).toEqual(["'none'"])
    expect(csp.get('form-action')).toEqual(["'self'"])
    expect(csp.get('frame-ancestors')).toEqual(["'none'"])
    expect(csp.get('script-src')).toEqual(expect.arrayContaining([
      "'self'", "'unsafe-inline'", 'https://challenges.cloudflare.com', 'https://cdn.shopify.com',
    ]))
    expect(csp.get('script-src')).not.toContain("'unsafe-eval'")
    expect(csp.get('style-src')).toEqual(expect.arrayContaining(["'self'", "'unsafe-inline'"]))
    expect(csp.get('connect-src')).toEqual(expect.arrayContaining([
      "'self'",
      'https://challenges.cloudflare.com',
      'https://ozero-store.myshopify.com',
      'https://checkout.ozero.com',
      'https://checkout-alt.ozero.com',
      'https://ozero.cc',
    ]))
    expect(csp.get('img-src')).toEqual(expect.arrayContaining([
      "'self'", 'data:', 'blob:', 'https://cdn.shopify.com', 'https://images.unsplash.com',
    ]))
    expect(csp.get('media-src')).toEqual(expect.arrayContaining(["'self'", 'blob:', 'https://cdn.shopify.com']))
    expect(csp.get('font-src')).toEqual(["'self'", 'data:'])
    expect(csp.get('worker-src')).toEqual(["'self'", 'blob:'])
    expect(csp.get('frame-src')).toEqual(expect.arrayContaining([
      "'self'",
      'https://challenges.cloudflare.com',
      'https://www.youtube.com',
      'https://www.youtube-nocookie.com',
      'https://player.vimeo.com',
    ]))
    expect(csp.has('report-uri')).toBe(false)
    expect(csp.has('report-to')).toBe(false)
  })

  it('adds Google sources only when analytics is allowed for the configured deployment', () => {
    const enabled = directives(buildBrowserSecurityHeaders(securityHeaderConfigFromRuntime(runtime))['Content-Security-Policy-Report-Only']!)
    expect(enabled.get('script-src')).toContain('https://www.googletagmanager.com')
    expect(enabled.get('connect-src')).toEqual(expect.arrayContaining([
      'https://www.googletagmanager.com',
      'https://*.google-analytics.com',
      'https://*.analytics.google.com',
    ]))
    expect(enabled.get('img-src')).toEqual(expect.arrayContaining([
      'https://www.googletagmanager.com',
      'https://*.google-analytics.com',
    ]))

    const disabledRuntime = structuredClone(runtime)
    disabledRuntime.public.analytics.allowedHosts = 'attacker.example'
    const disabledPolicy = buildBrowserSecurityHeaders(securityHeaderConfigFromRuntime(disabledRuntime))['Content-Security-Policy-Report-Only']!
    expect(disabledPolicy).not.toContain('googletagmanager.com')
    expect(disabledPolicy).not.toContain('google-analytics.com')
    expect(disabledPolicy).not.toContain('analytics.google.com')
  })

  it('rejects unvalidated runtime hosts instead of reflecting them into CSP', () => {
    const invalidRuntime = structuredClone(runtime)
    invalidRuntime.shopify.storeDomain = 'ozero.myshopify.com.evil.example'
    invalidRuntime.shopify.checkoutAllowedHosts = 'valid.example, https://evil.example/path, *.wild.example, injected.example; script-src *'
    invalidRuntime.public.shopifyPrivacy.checkoutRootDomain = 'https://evil.example'
    invalidRuntime.public.shopifyPrivacy.storefrontRootDomain = 'evil.example/path'

    const policy = buildBrowserSecurityHeaders(securityHeaderConfigFromRuntime(invalidRuntime))['Content-Security-Policy-Report-Only']!
    expect(policy).toContain('https://valid.example')
    expect(policy).not.toContain('myshopify.com.evil.example')
    expect(policy).not.toContain('https://evil.example')
    expect(policy).not.toContain('wild.example')
    expect(policy).not.toContain('injected.example')
  })

  it('replaces only the selected CSP directive', () => {
    expect(replaceCspDirective(
      "default-src 'self'; frame-ancestors 'none'; object-src 'none';",
      'frame-ancestors',
      ['https://ozero.myshopify.com', 'https://admin.shopify.com'],
    )).toBe("default-src 'self'; object-src 'none'; frame-ancestors https://ozero.myshopify.com https://admin.shopify.com;")
  })
})
