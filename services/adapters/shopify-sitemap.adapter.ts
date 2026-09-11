import type { SitemapProduct } from '~~/types/sitemap'

export interface ShopifySitemapProduct {
  id?: string | null
  handle?: string | null
  updatedAt?: string | null
}

export function mapShopifySitemapProduct(raw: ShopifySitemapProduct | null): SitemapProduct | null {
  const id = String(raw?.id ?? '').trim()
  const slug = String(raw?.handle ?? '').trim()
  // Match the catalog endpoint's accepted handles so every URL can open a PDP.
  if (!id || slug.length > 255 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) return null
  const updated = raw?.updatedAt ? new Date(raw.updatedAt) : undefined
  return {
    id,
    slug,
    ...(updated && Number.isFinite(updated.getTime()) ? { lastmod: updated.toISOString() } : {}),
  }
}
