import type { ProductCard } from '~~/types/product'

export interface HeroCta {
  label: string
  to: string
}

export interface HomeHero {
  eyebrow: string
  title: string
  subtitle: string
  imageSrc: string
  primaryCta: HeroCta
  secondaryCta: HeroCta
}

export interface HomeEditorial {
  eyebrow: string
  title: string
  body: string
  cta: HeroCta & { ariaLabel?: string }
  imageAlt: string
  imageSrc: string
}

export interface HomeTrustItem {
  id: string
  text: string
  icon: string
  to?: string
}

export interface HomeSupportingContent {
  editorial: HomeEditorial | null
  trustItems: HomeTrustItem[]
}

export interface HomePageData {
  slides: HomeHero[]
  products: ProductCard[]
}

export interface CmsSection {
  type: string
  props: Record<string, unknown>
}
