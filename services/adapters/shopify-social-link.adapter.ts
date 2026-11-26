import type { FooterSocialLink } from '~~/types/social'
import type { ShopifyMetaobjectTextField } from '~~/services/shopify/content'

export interface ShopifySocialLinkMetaobject {
  handle?: string | null
  platform?: ShopifyMetaobjectTextField | null
  label?: ShopifyMetaobjectTextField | null
  url?: ShopifyMetaobjectTextField | null
  sortOrder?: ShopifyMetaobjectTextField | null
  enabled?: ShopifyMetaobjectTextField | null
}

const PLATFORM_ICONS: Record<string, { icon: string; defaultLabel: string }> = {
  facebook: { icon: 'i-ozero-social-facebook', defaultLabel: 'Facebook' },
  instagram: { icon: 'i-ozero-social-instagram', defaultLabel: 'Instagram' },
  tiktok: { icon: 'i-ozero-social-tiktok', defaultLabel: 'TikTok' },
  youtube: { icon: 'i-lucide-youtube', defaultLabel: 'YouTube' },
  x: { icon: 'i-lucide-globe', defaultLabel: 'X' },
  twitter: { icon: 'i-lucide-globe', defaultLabel: 'X' },
  linkedin: { icon: 'i-lucide-linkedin', defaultLabel: 'LinkedIn' },
  pinterest: { icon: 'i-lucide-globe', defaultLabel: 'Pinterest' },
}

function normalizeSafeHttpsUrl(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    return url.toString()
  }
  catch {
    return null
  }
}

function sortOrderValue(raw: string | null | undefined, fallbackIndex: number): number {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return 10_000 + fallbackIndex
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : 10_000 + fallbackIndex
}

export function mapShopifySocialLinks(nodes: ShopifySocialLinkMetaobject[] | null | undefined): FooterSocialLink[] {
  const mapped = (nodes ?? [])
    .map((node, index) => {
      if (String(node?.enabled?.value ?? '').trim().toLowerCase() === 'false') return null
      const href = normalizeSafeHttpsUrl(String(node?.url?.value ?? ''))
      if (!href) return null
      const platform = String(node?.platform?.value ?? '').trim().toLowerCase()
      const known = PLATFORM_ICONS[platform]
      const label = String(node?.label?.value ?? '').trim() || known?.defaultLabel || platform
      if (!label) return null
      const id = String(node?.handle ?? '').trim() || platform || `social-${index + 1}`
      return {
        sortOrder: sortOrderValue(node?.sortOrder?.value, index),
        link: {
          id,
          label,
          href,
          icon: known?.icon ?? 'i-lucide-globe',
        } satisfies FooterSocialLink,
      }
    })
    .filter((entry): entry is { sortOrder: number; link: FooterSocialLink } => Boolean(entry))

  mapped.sort((a, b) => a.sortOrder - b.sortOrder)
  return mapped.map(entry => entry.link)
}
