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

export interface HomePageData {
  slides: HomeHero[]
  products: ProductCard[]
}

export interface CmsSection {
  type: string
  props: Record<string, unknown>
}
