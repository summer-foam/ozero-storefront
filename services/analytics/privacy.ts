import type { GoogleConsent, PrivacyPermissions } from '../../types/analytics'

export const DENIED_PERMISSIONS: PrivacyPermissions = { ready: false, analytics: false, marketing: false, saleOfData: false }
const CAMPAIGN_KEYS = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_id', 'utm_term', 'utm_content'])
const CLICK_KEYS = new Set(['gclid', 'dclid', 'gbraid', 'wbraid', '_gl', 'aleid', 'alart'])
const PRIVATE_ROUTE = /^\/(?:account|auth|login|register|forgot-password|orders|payment|shopify|checkout)(?:\/|$)/
const CLARITY_MASKED_ROUTE = /^\/(?:account|auth|login|register|forgot-password|orders|payment|shopify|checkout|private)(?:\/|$)/
const PUBLIC_ROUTE = /^\/(?:$|about$|contact$|faq$|help$|cart$|search(?:\/.*)?$|collections(?:\/[\p{L}\p{N}_-]+)?$|product\/[\p{L}\p{N}_-]+$|blog(?:\/[\p{L}\p{N}_-]+)?$|policies\/(?:privacy|returns|terms|shipping)$)/u

export function isClarityMaskedPath(pathname: string): boolean {
  try {
    const rawPath = pathname.split(/[?#]/, 1)[0] || '/'
    const decoded = decodeURIComponent(rawPath)
    const prefix = decoded.match(/^\/(?:ja|ko)(?=\/|$)/)?.[0] ?? ''
    const normalized = decoded.slice(prefix.length) || '/'
    return CLARITY_MASKED_ROUTE.test(normalized)
  }
  catch {
    // Malformed percent-encoding falls back to masking conservatively.
    return true
  }
}

export function safeAnalyticsText(value: unknown, maxLength = 100): string | null {
  // eslint-disable-next-line no-control-regex -- Control characters must not enter event parameters.
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) return null
  const text = value.trim().replace(/\s+/g, ' ')
  if (!text || text.length > maxLength || /@|https?:|www\.|(?:token|secret|password|email|code)\s*[=:]|(?:\+?\d[\s().-]*){7,}/i.test(text)) return null
  return text
}

export function sanitizeSearchTerm(term: string): string | null {
  return safeAnalyticsText(term)
}

export function toGoogleConsent(p: PrivacyPermissions): GoogleConsent {
  const state = (allowed: boolean) => p.ready && allowed ? 'granted' as const : 'denied' as const
  return {
    analytics_storage: state(p.analytics), ad_storage: state(p.marketing),
    ad_user_data: state(p.marketing && p.saleOfData), ad_personalization: state(p.marketing && p.saleOfData),
  }
}

export function sanitizePage(input: { url: string; title: string; referrer: string; allowAttribution?: boolean }) {
  const blocked = { location: '', title: 'Private page', referrer: '', trackable: false }
  try {
    const url = new URL(input.url)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return blocked
    const decoded = decodeURIComponent(url.pathname)
    const prefix = decoded.match(/^\/(?:ja|ko)(?=\/|$)/)?.[0] ?? ''
    const path = decoded.slice(prefix.length) || '/'
    if (PRIVATE_ROUTE.test(path) || !PUBLIC_ROUTE.test(path)) return { ...blocked, location: `${url.origin}/private` }
    const search = path === '/search' || path.startsWith('/search/')
    const output = new URL(`${url.origin}${search ? `${prefix}/search` : url.pathname}`)
    const page = url.searchParams.get('page')
    if (page && /^[1-9]\d{0,3}$/.test(page)) output.searchParams.set('page', page)
    if (input.allowAttribution) {
      for (const [key, value] of url.searchParams) {
        if (CAMPAIGN_KEYS.has(key) && safeAnalyticsText(value)) output.searchParams.set(key, value)
        if (CLICK_KEYS.has(key) && /^[a-zA-Z0-9_.~*-]{1,2048}$/.test(value)) output.searchParams.set(key, value)
      }
    }
    let referrer = ''
    try { const ref = new URL(input.referrer); if (['http:', 'https:'].includes(ref.protocol) && !ref.username && !ref.password) referrer = `${ref.origin}/` } catch { /* No referrer is valid. */ }
    return { location: output.href, title: search ? 'Search' : safeAnalyticsText(input.title, 150) || 'OZERO', referrer, trackable: true }
  } catch { return blocked }
}
