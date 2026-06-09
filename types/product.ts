export interface ProductCard {
  id: string
  slug: string
  title: string
  image: string
  price: number
  currency: string
}

export interface ProductColor {
  id: string
  name: string
  swatch?: string
  image?: string
}

export interface ProductSize {
  id: string
  label: string
}

export interface ProductVariant {
  skuId: string
  colorId: string
  sizeId: string
  price: number
  available: boolean
}

export interface ProductFeature {
  icon: string
  title: string
  description: string
}

export interface ProductSpec {
  label: string
  value: string
}

export interface ProductSpecGroup {
  title: string
  items: ProductSpec[]
}

export interface ProductRating {
  average: number
  count: number
}

export interface ProductDetail extends ProductCard {
  description: string
  subtitle: string
  images: string[]
  colors: ProductColor[]
  sizes: ProductSize[]
  variants: ProductVariant[]
  features: ProductFeature[]
  specGroups: ProductSpecGroup[]
  rating?: ProductRating
}
