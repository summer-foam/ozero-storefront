import { describe, expect, it } from 'vitest'
import {
  buildBrowserSecurityHeaders,
  replaceCspDirective,
  securityHeaderConfigFromRuntime,
} from '../../../server/utils/security/headers'

function directives(policy: string): Array<[string, string[]]> {
  return policy.split(';').map((part) => {
    const [name = '', ...sources] = part.trim().split(/\s+/)
    return [name, sources]
  }).filter(([name]) => name) as Array<[string, string[]]>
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

    expect(headers).toEqual({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), usb=()',
      'X-Permitted-Cross-Domain-Policies': 'none',
      'Strict-Transport-Security': 'max-age=31536000',
      'Content-Security-Policy-Report-Only': expect.any(String),
    })
    expect(headers['Strict-Transport-Security']).not.toMatch(/includeSubDomains|preload/i)
    for (const forbidden of ['X-Frame-Options', 'Cross-Origin-Opener-Policy', 'Cross-Origin-Embedder-Policy', 'Cross-Origin-Resource-Policy']) {
      expect(headers).not.toHaveProperty(forbidden)
    }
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

    expect(csp).toEqual([
      ['default-src', ["'self'"]],
      ['base-uri', ["'self'"]],
      ['object-src', ["'none'"]],
      ['form-action', ["'self'"]],
      ['frame-ancestors', ["'none'"]],
      ['script-src', ["'self'", "'unsafe-inline'", 'https://challenges.cloudflare.com', 'https://cdn.shopify.com', 'https://www.googletagmanager.com', 'https://s.axon.ai']],
      ['style-src', ["'self'", "'unsafe-inline'"]],
      ['connect-src', [
        "'self'",
        'https://challenges.cloudflare.com',
        'https://ozero-store.myshopify.com',
        'https://checkout.ozero.com',
        'https://checkout-alt.ozero.com',
        'https://ozero.cc',
        'https://www.googletagmanager.com',
        'https://www.google-analytics.com',
        'https://analytics.google.com',
        'https://region1.google-analytics.com',
        'https://region1.analytics.google.com',
        'https://s.axon.ai',
        'https://b.applovin.com',
        'https://b.quantarelay.net',
      ]],
      ['img-src', [
        "'self'", 'data:', 'blob:', 'https://cdn.shopify.com', 'https://images.unsplash.com',
        'https://www.googletagmanager.com', 'https://www.google-analytics.com',
        'https://b.applovin.com', 'https://cm.g.doubleclick.net',
      ]],
      ['media-src', ["'self'", 'blob:', 'https://cdn.shopify.com']],
      ['font-src', ["'self'", 'data:']],
      ['frame-src', [
        "'self'", 'https://challenges.cloudflare.com', 'https://ozero-store.myshopify.com',
        'https://checkout.ozero.com', 'https://checkout-alt.ozero.com', 'https://www.youtube.com',
        'https://www.youtube-nocookie.com', 'https://player.vimeo.com',
      ]],
      ['worker-src', ["'self'", 'blob:']],
    ])
    const sources = csp.flatMap(([, values]) => values)
    expect(sources).not.toContain('*')
    expect(sources).not.toContain('https:')
    expect(sources).not.toContain("'unsafe-eval'")
    expect(policy).not.toContain('attacker.example')
    expect(csp.some(([name]) => name === 'report-uri')).toBe(false)
    expect(csp.some(([name]) => name === 'report-to')).toBe(false)
  })

  it('adds Google and AppLovin sources only when analytics is allowed for the configured deployment', () => {
    const disabledRuntime = structuredClone(runtime)
    disabledRuntime.public.analytics.allowedHosts = 'attacker.example'
    const disabledPolicy = buildBrowserSecurityHeaders(securityHeaderConfigFromRuntime(disabledRuntime))['Content-Security-Policy-Report-Only']!
    expect(disabledPolicy).not.toContain('s.axon.ai')
    expect(disabledPolicy).not.toContain('b.applovin.com')
    expect(disabledPolicy).not.toContain('b.quantarelay.net')
    expect(disabledPolicy).not.toContain('cm.g.doubleclick.net')
    expect(directives(disabledPolicy)).toEqual([
      ['default-src', ["'self'"]],
      ['base-uri', ["'self'"]],
      ['object-src', ["'none'"]],
      ['form-action', ["'self'"]],
      ['frame-ancestors', ["'none'"]],
      ['script-src', ["'self'", "'unsafe-inline'", 'https://challenges.cloudflare.com', 'https://cdn.shopify.com']],
      ['style-src', ["'self'", "'unsafe-inline'"]],
      ['connect-src', [
        "'self'", 'https://challenges.cloudflare.com', 'https://ozero-store.myshopify.com',
        'https://checkout.ozero.com', 'https://checkout-alt.ozero.com', 'https://ozero.cc',
      ]],
      ['img-src', ["'self'", 'data:', 'blob:', 'https://cdn.shopify.com', 'https://images.unsplash.com']],
      ['media-src', ["'self'", 'blob:', 'https://cdn.shopify.com']],
      ['font-src', ["'self'", 'data:']],
      ['frame-src', [
        "'self'", 'https://challenges.cloudflare.com', 'https://ozero-store.myshopify.com',
        'https://checkout.ozero.com', 'https://checkout-alt.ozero.com', 'https://www.youtube.com',
        'https://www.youtube-nocookie.com', 'https://player.vimeo.com',
      ]],
      ['worker-src', ["'self'", 'blob:']],
    ])
  })

  it('rejects unvalidated runtime hosts instead of reflecting them into CSP', () => {
    const invalidRuntime = structuredClone(runtime)
    invalidRuntime.shopify.storeDomain = 'ozero.myshopify.com.evil.example'
    invalidRuntime.shopify.checkoutAllowedHosts = 'valid.example, https://evil.example/path, *.wild.example, injected.example; script-src *'
    invalidRuntime.public.shopifyPrivacy.checkoutRootDomain = 'https://evil.example'
    invalidRuntime.public.shopifyPrivacy.storefrontRootDomain = 'evil.example/path'

    const policy = buildBrowserSecurityHeaders(securityHeaderConfigFromRuntime(invalidRuntime))['Content-Security-Policy-Report-Only']!
    const frameSrc = directives(policy).find(([name]) => name === 'frame-src')?.[1] ?? []
    expect(policy).toContain('https://valid.example')
    expect(frameSrc).toContain('https://valid.example')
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
    )).toBe("default-src 'self'; frame-ancestors https://ozero.myshopify.com https://admin.shopify.com; object-src 'none';")
  })
})
