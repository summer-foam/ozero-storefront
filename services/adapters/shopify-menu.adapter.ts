import type { ShopifyMenu, ShopifyMenuItem } from '~~/services/shopify/content'
import type { FooterMenuGroup, SiteMenuLink } from '~~/types/navigation'

function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/^www\./, '')
}

function internalPath(path: string, locale: string): string {
  const url = new URL(path, 'https://internal.invalid')
  let pathname = url.pathname.replace(/^\/(?:en|ko|ja|zh)(?:-[a-z]{2})?(?=\/|$)/i, '') || '/'
  pathname = pathname.replace(/^\/products(?=\/|$)/, '/product')
  // Shopify pages are represented by explicit Nuxt routes.
  pathname = pathname.replace(/^\/pages\/(about|contact|faq)(?=\/|$)/, '/$1')
  pathname = pathname.replace(/^\/policies\/(shipping-policy|refund-policy|privacy-policy|terms-of-service)(?=\/|$)/, (_, policy: string) => {
    const routes: Record<string, string> = { 'shipping-policy': 'shipping', 'refund-policy': 'returns', 'privacy-policy': 'privacy', 'terms-of-service': 'terms' }
    return `/policies/${routes[policy]}`
  })
  const prefix = locale === 'en' ? '' : `/${locale}`
  return `${prefix}${pathname === '/' && prefix ? '' : pathname}${url.search}${url.hash}`
}

export function normalizeShopifyLink(value: string, internalHosts: string[] = [], locale = 'en'): { to: string; external: boolean } | null {
  const target = value.trim()
  if (!target || target === '#' || target.includes('\\')) return null
  if (target.startsWith('#') || target.startsWith('?')) return { to: target, external: false }
  if (target.startsWith('/') && !target.startsWith('//')) return { to: internalPath(target, locale), external: false }
  try {
    const url = new URL(target)
    if (!['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol) || url.username || url.password) return null
    const isInternal = ['https:', 'http:'].includes(url.protocol) && internalHosts.map(normalizeHost).includes(normalizeHost(url.hostname))
    return isInternal
      ? { to: internalPath(`${url.pathname}${url.search}${url.hash}`, locale), external: false }
      : { to: url.toString(), external: true }
  } catch { return null }
}

/** Rewrite only link fields in the stable content model; images and prose stay intact. */
export function localizeShopifyContentLinks<T>(content: T, internalHosts: string[], locale = 'en'): T {
  if (Array.isArray(content)) return content.map(item => localizeShopifyContentLinks(item, internalHosts, locale)) as T
  if (!content || typeof content !== 'object') return content
  return Object.fromEntries(Object.entries(content).map(([key, value]) => {
    if (key === 'external' && 'to' in content && typeof content.to === 'string') return [key, normalizeShopifyLink(content.to, internalHosts, locale)?.external ?? value]
    if (typeof value === 'string' && ['to', 'link', 'linkUrl', 'buttonUrl', 'href'].includes(key)) {
      return [key, normalizeShopifyLink(value, internalHosts, locale)?.to ?? value]
    }
    if (typeof value === 'string' && ['bodyHtml', 'descriptionHtml'].includes(key)) {
      return [key, value.replace(/href="([^"]*)"/g, (_, href: string) => {
        const target = normalizeShopifyLink(href.replace(/&amp;/g, '&'), internalHosts, locale)?.to ?? href
        return `href="${target.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`
      })]
    }
    // Button objects use url; image objects use url too, so only recognize button shape.
    if (key === 'url' && typeof value === 'string' && 'label' in content) return [key, normalizeShopifyLink(value, internalHosts, locale)?.to ?? value]
    return [key, localizeShopifyContentLinks(value, internalHosts, locale)]
  })) as T
}

function isAccentLink(label: string, to: string): boolean {
  return label.trim().toLowerCase() === 'sale' || /^\/(?:ko\/|ja\/)?collections\/sale(?:[/?#]|$)/i.test(to)
}

function mapItem(item: ShopifyMenuItem, internalHosts: string[], locale: string): SiteMenuLink | null {
  const label = String(item.title ?? '').trim()
  const target = normalizeShopifyLink(String(item.url ?? ''), internalHosts, locale)
  if (!label || !target) return null

  return {
    id: String(item.id ?? '').trim() || `${label}-${target.to}`,
    label,
    to: target.to,
    external: target.external,
    children: mapShopifyMenuLinks(item.items ?? [], internalHosts, locale),
    accent: isAccentLink(label, target.to),
  }
}

export function mapShopifyMenuLinks(items: ShopifyMenuItem[], internalHosts: string[], locale = 'en'): SiteMenuLink[] {
  return items
    .map(item => mapItem(item, internalHosts, locale))
    .filter((item): item is SiteMenuLink => Boolean(item))
}

export function mapShopifyFooterGroups(
  menu: Pick<ShopifyMenu, 'items'> | null | undefined,
  internalHosts: string[],
  locale = 'en',
): FooterMenuGroup[] {
  return (menu?.items ?? [])
    .map((item, index) => ({
      id: String(item.id ?? '').trim() || `footer-group-${index + 1}`,
      title: String(item.title ?? '').trim(),
      links: mapShopifyMenuLinks(item.items ?? [], internalHosts, locale),
    }))
    .filter(group => Boolean(group.title) && group.links.length > 0)
}
