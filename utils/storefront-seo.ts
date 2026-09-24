import { VIP_PRIVATE_PRODUCT_HANDLES } from '~~/config/vip-campaign'
import { getEnabledStorefrontMarket, INDEXABLE_STOREFRONT_MARKETS, localeCodeFromPath } from '~~/config/storefront-markets'

export interface StorefrontAlternative { hreflang: string; href: string }
export interface ProductAlternativesState { path: string; alternatives: StorefrontAlternative[] }

export function isPrivateStorefrontPath(path: string): boolean {
  if (VIP_PRIVATE_PRODUCT_HANDLES.some(handle => path.replace(/^\/(?:ja|ko)(?=\/|$)/, '').replace(/\/$/, '') === '/product/' + handle)) return true
  return /^\/(?:private|account|shopify|cart|checkout|orders|login|register|forgot-password)(?:\/|$)/.test(path.replace(/^\/(?:ja|ko)(?=\/|$)/, ''))
}

export function isIndexableStorefrontPath(path: string): boolean {
  return getEnabledStorefrontMarket(localeCodeFromPath(path)).indexable && !isPrivateStorefrontPath(path)
}

/** Apply the HTML policy to generated Markdown after representation middleware runs. */
export function storefrontResponseHeaders(pathname: string): Record<string, string> {
  if (/^\/(?:api(?:\/|$)|_|@)/.test(pathname)) return {}
  const path = pathname.replace(/\.md$/, '').replace(/\/index$/, '') || '/'
  if (isPrivateStorefrontPath(path)) return {
    'X-Robots-Tag': 'noindex, nofollow',
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
  }
  return isIndexableStorefrontPath(path) ? {} : { 'X-Robots-Tag': 'noindex, follow' }
}

/** Never manufacture an alternate for a product that is not sold in that market. */
export function filterStorefrontAlternatives<T extends { rel?: string; hreflang?: string; href?: string }>(
  links: T[], path: string, productState?: ProductAlternativesState | null, siteUrl = '',
): Array<T | { rel: string; hreflang: string; href: string }> {
  const ordinary = links.filter(link => link.rel !== 'alternate' || !link.hreflang)
  if (!isIndexableStorefrontPath(path)) return ordinary
  if (/^\/(?:(?:ja|ko)\/)?product\//.test(path)) {
    return [...ordinary, ...(productState?.path === path ? productState.alternatives : []).map(alternate => ({
      rel: 'alternate', hreflang: alternate.hreflang, href: new URL(alternate.href, siteUrl).href,
    }))]
  }
  const languages = new Set<string>(['x-default', ...INDEXABLE_STOREFRONT_MARKETS.flatMap(market => [market.language, market.locale])])
  return links.filter(link => link.rel !== 'alternate' || !link.hreflang || languages.has(link.hreflang))
}
