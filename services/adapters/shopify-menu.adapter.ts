import type { ShopifyMenu, ShopifyMenuItem } from '~~/services/shopify/content'
import type { FooterMenuGroup, SiteMenuLink } from '~~/types/navigation'

function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/^www\./, '')
}

const HEADLESS_ROUTE_ROOTS = '(?:about|account|blog|cart|checkout|collections|contact|faq|orders|pages|policies|search)'
const SHOPIFY_LOCALE_PREFIX = new RegExp(`^/[a-z]{2}(?:-[a-z]{2})?(/${HEADLESS_ROUTE_ROOTS}(?:[/?#]|$).*)$`, 'i')

function stripShopifyLocalePrefix(path: string): string {
  return path.match(SHOPIFY_LOCALE_PREFIX)?.[1] ?? path
}

function normalizeTarget(value: string, internalHosts: string[]): { to: string, external: boolean } | null {
  const target = value.trim()
  if (!target || target === '#') return null
  if (target.startsWith('/')) return { to: stripShopifyLocalePrefix(target), external: false }

  try {
    const url = new URL(target)
    const host = normalizeHost(url.hostname)
    const isInternal = internalHosts.map(normalizeHost).includes(host)
      || host.endsWith('.myshopify.com')
    if (isInternal) {
      const path = `${url.pathname}${url.search}${url.hash}` || '/'
      return { to: stripShopifyLocalePrefix(path), external: false }
    }
    return { to: url.toString(), external: true }
  }
  catch {
    return null
  }
}

function isAccentLink(label: string, to: string): boolean {
  return label.trim().toLowerCase() === 'sale' || /^\/collections\/sale(?:[/?#]|$)/i.test(to)
}

function mapItem(item: ShopifyMenuItem, internalHosts: string[]): SiteMenuLink | null {
  const label = String(item.title ?? '').trim()
  const target = normalizeTarget(String(item.url ?? ''), internalHosts)
  if (!label || !target) return null

  return {
    id: String(item.id ?? '').trim() || `${label}-${target.to}`,
    label,
    to: target.to,
    external: target.external,
    children: mapShopifyMenuLinks(item.items ?? [], internalHosts),
    accent: isAccentLink(label, target.to),
  }
}

export function mapShopifyMenuLinks(items: ShopifyMenuItem[], internalHosts: string[]): SiteMenuLink[] {
  return items
    .map(item => mapItem(item, internalHosts))
    .filter((item): item is SiteMenuLink => Boolean(item))
}

export function mapShopifyFooterGroups(
  menu: Pick<ShopifyMenu, 'items'> | null | undefined,
  internalHosts: string[],
): FooterMenuGroup[] {
  return (menu?.items ?? [])
    .map((item, index) => ({
      id: String(item.id ?? '').trim() || `footer-group-${index + 1}`,
      title: String(item.title ?? '').trim(),
      links: mapShopifyMenuLinks(item.items ?? [], internalHosts),
    }))
    .filter(group => Boolean(group.title) && group.links.length > 0)
}
