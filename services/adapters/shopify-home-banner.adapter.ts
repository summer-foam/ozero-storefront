import type { ShopifyHomeBannerMetaobject } from '~~/services/shopify/content'
import type { HomeHero } from '~~/types/cms-section'

const DEFAULT_PRIMARY_CTA = { label: 'Shop Now', to: '/' }
const DEFAULT_SECONDARY_CTA = { label: 'Explore All', to: '/' }

function fieldValue(field?: { value?: string | null } | null): string {
  return String(field?.value ?? '').trim()
}

function sortOrder(banner: ShopifyHomeBannerMetaobject): number {
  const rawValue = fieldValue(banner.sortOrder)
  if (!rawValue) return Number.POSITIVE_INFINITY
  const value = Number(rawValue)
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY
}

function imageUrl(banner: ShopifyHomeBannerMetaobject): string {
  return String(banner.desktopImage?.reference?.image?.url ?? '').trim()
}

export function mapShopifyHomeBanners(banners: ShopifyHomeBannerMetaobject[]): HomeHero[] {
  return banners
    .map((banner, index) => ({ banner, index }))
    .filter(({ banner }) => Boolean(fieldValue(banner.heading) && imageUrl(banner)))
    .sort((left, right) => sortOrder(left.banner) - sortOrder(right.banner) || left.index - right.index)
    .map(({ banner }) => ({
      eyebrow: fieldValue(banner.eyebrow),
      title: fieldValue(banner.heading),
      subtitle: fieldValue(banner.description),
      imageSrc: imageUrl(banner),
      primaryCta: {
        label: fieldValue(banner.primaryButtonLabel) || DEFAULT_PRIMARY_CTA.label,
        to: fieldValue(banner.primaryButtonUrl) || DEFAULT_PRIMARY_CTA.to,
      },
      secondaryCta: {
        label: fieldValue(banner.secondaryButtonLabel) || DEFAULT_SECONDARY_CTA.label,
        to: fieldValue(banner.secondaryButtonUrl) || DEFAULT_SECONDARY_CTA.to,
      },
    }))
}
