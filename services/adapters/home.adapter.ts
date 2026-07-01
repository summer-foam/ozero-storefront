import type { HomePageData, HomeHero } from '~~/types/cms-section'
import type { ProductCard } from '~~/types/product'
import type { RawProduct } from '~~/services/adapters/product.adapter'

export interface RawBanner {
  title?: string
  mainText?: string
  subText?: string
  image?: string
  linkUrl?: string
}

export interface RawHomeData {
  bannerVMs?: RawBanner[]
  homeNewProducts?: RawProduct[]
}

// The home banner shape carries no eyebrow/CTA-label fields, so the adapter
// supplies these defaults. TODO: source CTA labels from the backend (or a CMS)
// once banner content is finalised.
const DEFAULT_PRIMARY_CTA_LABEL = 'Shop Now'
const HOME_PATH = '/'
const COLLECTIONS_INDEX_PATH = '/collections'
const SECONDARY_CTA: HomeHero['secondaryCta'] = { label: 'Explore All', to: HOME_PATH }

function normalizeHomeCtaPath(linkUrl?: string): string {
  const target = String(linkUrl || HOME_PATH)
  return target.replace(/\/$/, '') === COLLECTIONS_INDEX_PATH ? HOME_PATH : target
}

export function mapHomeHero(raw?: RawBanner): HomeHero {
  return {
    eyebrow: String(raw?.title ?? ''),
    title: String(raw?.mainText ?? ''),
    subtitle: String(raw?.subText ?? ''),
    imageSrc: String(raw?.image ?? ''),
    primaryCta: {
      label: DEFAULT_PRIMARY_CTA_LABEL,
      to: normalizeHomeCtaPath(raw?.linkUrl)
    },
    secondaryCta: SECONDARY_CTA
  }
}

export function mapHomeData(raw?: RawHomeData): HomePageData {
  const slides = (raw?.bannerVMs ?? []).map(mapHomeHero)
  // TODO: "Best Sellers" has no dedicated product list in the backend
  // (`bestSellers` is banner-shaped). Repoint to homeDiscoverProducts /
  // homeDiscountProducts here if that fits the design better.
  const products: ProductCard[] = (raw?.homeNewProducts ?? []).map(mapProductCard)

  return { slides, products }
}
