import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

async function loadConfig(siteUrl: string | undefined, nodeEnv: 'development' | 'production') {
  vi.stubEnv('NODE_ENV', nodeEnv)
  if (siteUrl === undefined) {
    delete process.env.NUXT_PUBLIC_SITE_URL
  }
  else {
    vi.stubEnv('NUXT_PUBLIC_SITE_URL', siteUrl)
  }
  vi.resetModules()
  const module = await import('../../../nuxt.config')
  return module.default as {
    devtools: { enabled: boolean }
    routeRules: Record<string, {
      headers?: Record<string, string>
      robots?: string | false
    }>
    runtimeConfig: {
      security: { trustedClientIpHeader: string }
      cloudflare: { apiToken: string; zoneId: string; purgeEnabled: boolean }
      contactClientIpHeader: string
      contactCaptchaProvider: string
      guestOrderCaptchaProvider: string
      newsletterCaptchaProvider: string
      loginCaptchaProvider: string
      public: {
        siteUrl: string
        contactCaptchaProvider: string
        guestOrderCaptchaProvider: string
        newsletterCaptchaProvider: string
        loginCaptchaProvider: string
      }
    }
    site: { url: string, indexable: boolean }
    sitemap: { sitemaps: false, sources: unknown[], exclude: string[] }
  }
}

describe('production deployment origin configuration', () => {
  beforeEach(() => {
    vi.stubGlobal('defineNuxtConfig', <T>(config: T) => config)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it.each([
    ['https://ozero.cc', false],
    ['https://ozero.com', true],
  ] as const)('accepts %s with the intended indexability', async (siteUrl, indexable) => {
    const config = await loadConfig(siteUrl, 'production')
    expect(config.runtimeConfig.public.siteUrl).toBe(siteUrl)
    expect(config.site).toMatchObject({ url: siteUrl, indexable })
    expect(config.devtools.enabled).toBe(false)
  })

  it.each([
    'https://www.ozero.cc',
    'https://www.ozero.com',
    'http://ozero.cc',
    'https://ozero.cc/',
    'https://ozero.com/path',
    'https://ozero.com?preview=1',
    'https://ozero.com#preview',
    'https://user:password@ozero.com',
  ])('rejects an invalid production site URL: %s', async (siteUrl) => {
    await expect(loadConfig(siteUrl, 'production')).rejects.toThrow(/NUXT_PUBLIC_SITE_URL/)
  })

  it.each([undefined, ''])('uses the canonical apex production default for: %s', async (siteUrl) => {
    const config = await loadConfig(siteUrl, 'production')
    expect(config.runtimeConfig.public.siteUrl).toBe('https://ozero.com')
    expect(config.site).toMatchObject({ url: 'https://ozero.com', indexable: true })
    expect(config.devtools.enabled).toBe(false)
  })

  it('preserves the development default and DevTools', async () => {
    const config = await loadConfig(undefined, 'development')
    expect(config.runtimeConfig.public.siteUrl).toBe('https://ozero.com')
    expect(config.site).toMatchObject({ url: 'https://ozero.com', indexable: true })
    expect(config.devtools.enabled).toBe(true)
  })

  it('keeps the shared and one-release Contact fallback headers as separate private runtime fields', async () => {
    const config = await loadConfig(undefined, 'development')

    expect(config.runtimeConfig.security.trustedClientIpHeader).toBe('')
    expect(config.runtimeConfig.contactClientIpHeader).toBe('')
    expect(config.runtimeConfig.cloudflare).toEqual({
      apiToken: '',
      zoneId: '',
      purgeEnabled: true,
    })
    expect('cloudflare' in config.runtimeConfig.public).toBe(false)
  })

  it('mirrors every server captcha provider flag into public client config', async () => {
    vi.stubEnv('NUXT_CONTACT_CAPTCHA_PROVIDER', 'turnstile')
    vi.stubEnv('NUXT_GUEST_ORDER_CAPTCHA_PROVIDER', 'turnstile')
    vi.stubEnv('NUXT_NEWSLETTER_CAPTCHA_PROVIDER', 'turnstile')
    vi.stubEnv('NUXT_LOGIN_CAPTCHA_PROVIDER', 'turnstile')

    const config = await loadConfig(undefined, 'development')

    expect(config.runtimeConfig.contactCaptchaProvider).toBe('turnstile')
    expect(config.runtimeConfig.guestOrderCaptchaProvider).toBe('turnstile')
    expect(config.runtimeConfig.newsletterCaptchaProvider).toBe('turnstile')
    expect(config.runtimeConfig.loginCaptchaProvider).toBe('turnstile')
    expect(config.runtimeConfig.public).toMatchObject({
      contactCaptchaProvider: 'turnstile',
      guestOrderCaptchaProvider: 'turnstile',
      newsletterCaptchaProvider: 'turnstile',
      loginCaptchaProvider: 'turnstile',
    })
  })

  it('defaults every public captcha provider to none', async () => {
    const config = await loadConfig(undefined, 'development')

    expect(config.runtimeConfig.public).toMatchObject({
      contactCaptchaProvider: 'none',
      guestOrderCaptchaProvider: 'none',
      newsletterCaptchaProvider: 'none',
      loginCaptchaProvider: 'none',
    })
  })

  it('mirrors a public-only provider into private config during direct Nuxt startup', async () => {
    vi.stubEnv('NUXT_PUBLIC_GUEST_ORDER_CAPTCHA_PROVIDER', 'turnstile')

    const config = await loadConfig(undefined, 'development')

    expect(config.runtimeConfig.guestOrderCaptchaProvider).toBe('turnstile')
    expect(config.runtimeConfig.public.guestOrderCaptchaProvider).toBe('turnstile')
  })

  it('serves sitemap XML directly for AI discovery with separate catalog and journal sources', async () => {
    const config = await loadConfig(undefined, 'development')
    expect(config.sitemap.sitemaps).toBe(false)
    expect(config.sitemap.sources).toEqual([
      ['/api/__sitemap__/urls', { timeout: 60000 }],
      ['/api/__sitemap__/blog', { timeout: 60000 }],
    ])
    expect(config.sitemap.exclude).toEqual(expect.arrayContaining(['/*/blog', '/*/blog/**', '/blogs', '/blogs/**', '/*/blogs', '/*/blogs/**']))
    expect(config.sitemap.exclude).not.toContain('/blog')
    expect(config.sitemap.exclude).not.toContain('/blog/**')
  })

  it.each([
    '/_nuxt/**',
    '/_ipx/**',
  ])('marks immutable generated assets for one-year browser and edge reuse: %s', async (route) => {
    const config = await loadConfig(undefined, 'development')

    expect(config.routeRules[route]?.headers?.['Cache-Control']).toBe(
      'public, max-age=31536000, s-maxage=31536000, immutable',
    )
  })

  it.each([
    '/',
    '/ja',
    '/collections/**',
    '/ko/search/**',
    '/ja/policies/**',
    '/contact',
  ])('allows only reviewed public HTML routes to be cached at the edge for five minutes: %s', async (route) => {
    const config = await loadConfig(undefined, 'development')

    expect(config.routeRules[route]?.headers?.['Cache-Control']).toBe(
      'public, max-age=0, s-maxage=300, stale-while-revalidate=60',
    )
  })

  it.each([
    '/blog',
    '/blog/**',
    '/ja/blog',
    '/ja/blog/**',
    '/ko/blog',
    '/ko/blog/**',
    '/product/**',
    '/ja/product/**',
    '/cart/**',
    '/ko/payment/**',
    '/api/**',
    '/_nuxt/builds/latest.json',
  ])('keeps dynamic and customer-sensitive routes out of shared caches: %s', async (route) => {
    const config = await loadConfig(undefined, 'development')

    expect(config.routeRules[route]?.headers?.['Cache-Control']).toBe('private, no-store')
  })

  it('rejects a direct Nuxt private/public provider conflict', async () => {
    vi.stubEnv('NUXT_CONTACT_CAPTCHA_PROVIDER', 'turnstile')
    vi.stubEnv('NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER', 'none')

    await expect(loadConfig(undefined, 'development')).rejects.toThrow(
      /Conflicting NUXT_CONTACT_CAPTCHA_PROVIDER and NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER/,
    )
  })

  it('rejects unsupported providers during direct Nuxt config evaluation', async () => {
    vi.stubEnv('NUXT_LOGIN_CAPTCHA_PROVIDER', 'recaptcha')

    await expect(loadConfig(undefined, 'production')).rejects.toThrow(
      /NUXT_LOGIN_CAPTCHA_PROVIDER must be exactly none or turnstile/,
    )
  })
})
