import { isAnalyticsAllowed, parseAnalyticsConfig } from '~~/config/analytics-runtime'

export interface BrowserSecurityHeaderConfig {
  siteUrl: string
  shopifyStoreDomain: string
  checkoutAllowedHosts: string
  shopifyPrivacyCheckoutRootDomain: string
  shopifyPrivacyStorefrontRootDomain: string
  analytics: Record<string, unknown>
  useMock: boolean
}

interface RuntimeSecurityConfig {
  shopify?: {
    storeDomain?: unknown
    checkoutAllowedHosts?: unknown
  }
  public?: {
    siteUrl?: unknown
    useMock?: unknown
    analytics?: unknown
    shopifyPrivacy?: {
      checkoutRootDomain?: unknown
      storefrontRootDomain?: unknown
    }
  }
}

const stringValue = (value: unknown): string => typeof value === 'string' ? value.trim() : ''

function deploymentUrl(value: string): URL | null {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol)
      && !url.username
      && !url.password
      && url.pathname === '/'
      && !url.search
      && !url.hash
      ? url
      : null
  }
  catch {
    return null
  }
}

function validHostname(value: string): boolean {
  return value.length <= 253
    && value.includes('.')
    && value.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
}

function httpsOrigin(hostname: string): string | null {
  const normalized = hostname.trim().toLowerCase()
  return validHostname(normalized) ? `https://${normalized}` : null
}

function shopifyStoreOrigin(hostname: string): string | null {
  const normalized = hostname.trim().toLowerCase()
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(normalized) ? `https://${normalized}` : null
}

function unique(values: Array<string | null>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))]
}

export function securityHeaderConfigFromRuntime(runtime: unknown): BrowserSecurityHeaderConfig {
  const config = runtime && typeof runtime === 'object' ? runtime as RuntimeSecurityConfig : {}
  const publicConfig = config.public ?? {}
  const privacy = publicConfig.shopifyPrivacy ?? {}
  return {
    siteUrl: stringValue(publicConfig.siteUrl),
    shopifyStoreDomain: stringValue(config.shopify?.storeDomain),
    checkoutAllowedHosts: stringValue(config.shopify?.checkoutAllowedHosts),
    shopifyPrivacyCheckoutRootDomain: stringValue(privacy.checkoutRootDomain),
    shopifyPrivacyStorefrontRootDomain: stringValue(privacy.storefrontRootDomain),
    analytics: publicConfig.analytics && typeof publicConfig.analytics === 'object'
      ? publicConfig.analytics as Record<string, unknown>
      : {},
    useMock: publicConfig.useMock === true,
  }
}

function contentSecurityPolicy(config: BrowserSecurityHeaderConfig, frameAncestors: string[]): string {
  const site = deploymentUrl(config.siteUrl)
  const analytics = parseAnalyticsConfig(config.analytics)
  const analyticsEnabled = Boolean(site && isAnalyticsAllowed(analytics, site.hostname.toLowerCase(), config.useMock))
  const checkoutOrigins = config.checkoutAllowedHosts.split(',').map(httpsOrigin)
  const shopifyCheckoutOrigins = unique([
    shopifyStoreOrigin(config.shopifyStoreDomain),
    ...checkoutOrigins,
    httpsOrigin(config.shopifyPrivacyCheckoutRootDomain),
  ])
  const shopifyConnectSources = unique([
    ...shopifyCheckoutOrigins,
    httpsOrigin(config.shopifyPrivacyStorefrontRootDomain),
  ])
  const googleScriptSources = analyticsEnabled ? ['https://www.googletagmanager.com'] : []
  const googleConnectSources = analyticsEnabled
    ? [
        'https://www.googletagmanager.com',
        'https://www.google-analytics.com',
        'https://analytics.google.com',
        'https://region1.google-analytics.com',
        'https://region1.analytics.google.com',
      ]
    : []
  const googleImageSources = analyticsEnabled
    ? ['https://www.googletagmanager.com', 'https://www.google-analytics.com']
    : []
  const applovinScriptSources = analyticsEnabled ? ['https://s.axon.ai'] : []
  const applovinConnectSources = analyticsEnabled
    ? [
        'https://s.axon.ai',
        'https://b.applovin.com',
        'https://b.quantarelay.net',
      ]
    : []
  const applovinImageSources = analyticsEnabled
    ? [
        'https://b.applovin.com',
        'https://cm.g.doubleclick.net',
      ]
    : []

  const directives: Array<[string, string[]]> = [
    ['default-src', ["'self'"]],
    ['base-uri', ["'self'"]],
    ['object-src', ["'none'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', frameAncestors],
    ['script-src', ["'self'", "'unsafe-inline'", 'https://challenges.cloudflare.com', 'https://cdn.shopify.com', ...googleScriptSources, ...applovinScriptSources]],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['connect-src', ["'self'", 'https://challenges.cloudflare.com', ...shopifyConnectSources, ...googleConnectSources, ...applovinConnectSources]],
    ['img-src', ["'self'", 'data:', 'blob:', 'https://cdn.shopify.com', 'https://images.unsplash.com', ...googleImageSources, ...applovinImageSources]],
    ['media-src', ["'self'", 'blob:', 'https://cdn.shopify.com']],
    ['font-src', ["'self'", 'data:']],
    ['frame-src', ["'self'", 'https://challenges.cloudflare.com', ...shopifyCheckoutOrigins, 'https://www.youtube.com', 'https://www.youtube-nocookie.com', 'https://player.vimeo.com']],
    ['worker-src', ["'self'", 'blob:']],
  ]
  return directives.map(([name, sources]) => `${name} ${unique(sources).join(' ')}`).join('; ') + ';'
}

export function buildBrowserSecurityHeaders(
  config: BrowserSecurityHeaderConfig,
  frameAncestors: string[] = ["'none'"],
): Record<string, string> {
  const site = deploymentUrl(config.siteUrl)
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), usb=()',
    'X-Permitted-Cross-Domain-Policies': 'none',
    ...(site?.protocol === 'https:' ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
    'Content-Security-Policy-Report-Only': contentSecurityPolicy(config, frameAncestors),
  }
}

export function replaceCspDirective(
  policy: string,
  directiveName: string,
  sources: string[],
): string {
  let replaced = false
  const directives = policy.split(';')
    .map(value => value.trim())
    .filter(Boolean)
    .map((value) => {
      if (!new RegExp(`^${directiveName}(?:\\s|$)`, 'i').test(value)) return value
      replaced = true
      return `${directiveName} ${sources.join(' ')}`
    })
  if (!replaced) directives.push(`${directiveName} ${sources.join(' ')}`)
  return `${directives.join('; ')};`
}
