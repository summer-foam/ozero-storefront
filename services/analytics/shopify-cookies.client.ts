import { buildUUID } from '@shopify/hydrogen-react/cookies-utils'
import {
  SHOPIFY_UNIQUE_TOKEN_HEADER,
  SHOPIFY_VISIT_TOKEN_HEADER,
  getTrackingValues,
} from '@shopify/hydrogen-react/tracking-utils'
import type { PrivacyPermissions } from '../../types/analytics'

const ATTRIBUTION_COOKIES = ['_shopify_y', '_shopify_s'] as const
const SHOPIFY_Y_MAX_AGE_SECONDS = 365 * 24 * 60 * 60
const SHOPIFY_S_MAX_AGE_SECONDS = 30 * 60
const SAFE_TOKEN_PATTERN = /^[A-Za-z0-9._-]{8,128}$/
const ROOT_DOMAIN_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i

function resolveCookieDomain(hostname: string, storefrontRootDomain?: string): string {
  const host = hostname.trim().toLowerCase()
  const root = String(storefrontRootDomain ?? '').trim().toLowerCase().replace(/^\.+/, '')
  if (!root || !ROOT_DOMAIN_PATTERN.test(root)) return ''
  if (host === root || host.endsWith(`.${root}`)) return root
  return ''
}

function writeCookie(name: string, value: string, maxAgeSeconds: number, domain: string, secure: boolean) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'SameSite=Lax',
  ]
  if (domain) parts.push(`Domain=.${domain}`)
  if (secure) parts.push('Secure')
  document.cookie = parts.join('; ')
}

function expireCookie(name: string, domain: string, secure: boolean) {
  const parts = [
    `${name}=`,
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'SameSite=Lax',
  ]
  if (domain) parts.push(`Domain=.${domain}`)
  if (secure) parts.push('Secure')
  document.cookie = parts.join('; ')
}

export function clearShopifyAttributionCookies(options: { storefrontRootDomain?: string } = {}): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return

  const domain = resolveCookieDomain(window.location.hostname, options.storefrontRootDomain)
  const secure = window.location.protocol === 'https:'
  for (const name of ATTRIBUTION_COOKIES) {
    expireCookie(name, '', secure)
    if (domain) expireCookie(name, domain, secure)
  }
}

export interface SyncShopifyCookiesOptions {
  allowed: boolean
  storefrontRootDomain?: string
}

/**
 * Ensure `_shopify_y` (1 year) and `_shopify_s` (30m rolling session) exist
 * and share the storefront root domain with Shopify Hosted Checkout whenever
 * Shopify Customer Privacy allows analytics. On withdrawal,
 * `clearShopifyAttributionCookies` expires both cookies.
 */
export function syncShopifyAttributionCookies(options: SyncShopifyCookiesOptions): {
  uniqueToken: string
  visitToken: string
} {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { uniqueToken: '', visitToken: '' }
  }
  if (!options.allowed) {
    return { uniqueToken: '', visitToken: '' }
  }

  const current = getTrackingValues()
  const uniqueToken = SAFE_TOKEN_PATTERN.test(current.uniqueToken) ? current.uniqueToken : buildUUID()
  const visitToken = SAFE_TOKEN_PATTERN.test(current.visitToken) ? current.visitToken : buildUUID()
  const domain = resolveCookieDomain(window.location.hostname, options.storefrontRootDomain)
  const secure = window.location.protocol === 'https:'

  writeCookie('_shopify_y', uniqueToken, SHOPIFY_Y_MAX_AGE_SECONDS, domain, secure)
  writeCookie('_shopify_s', visitToken, SHOPIFY_S_MAX_AGE_SECONDS, domain, secure)
  return { uniqueToken, visitToken }
}

export function applyShopifyAttributionConsent(
  permissions: PrivacyPermissions,
  options: { enabled: boolean; storefrontRootDomain?: string },
): void {
  if (!permissions.ready) return

  if (!permissions.analytics) {
    clearShopifyAttributionCookies({ storefrontRootDomain: options.storefrontRootDomain })
  }
  else if (options.enabled) {
    syncShopifyAttributionCookies({ allowed: true, storefrontRootDomain: options.storefrontRootDomain })
  }
}

/**
 * Read current Shopify attribution headers (`X-Shopify-UniqueToken` and
 * `X-Shopify-VisitToken`) on the client so server-side Storefront API calls
 * (cart mutations and checkout creation) maintain end-to-end session attribution.
 */
export function readShopifyAttributionHeaders(): Record<string, string> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return {}
  const { uniqueToken, visitToken } = getTrackingValues()
  const headers: Record<string, string> = {}
  if (SAFE_TOKEN_PATTERN.test(uniqueToken)) {
    headers[SHOPIFY_UNIQUE_TOKEN_HEADER] = uniqueToken
  }
  if (SAFE_TOKEN_PATTERN.test(visitToken)) {
    headers[SHOPIFY_VISIT_TOKEN_HEADER] = visitToken
  }
  return headers
}
