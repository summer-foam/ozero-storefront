export interface ProductCard {
  id: string
  slug: string
  title: string
  image: string
  /** Optional alternate shot, revealed on hover (Satisfy-style image swap). */
  hoverImage?: string
  price: number
  /** Pre-discount list price (default SKU) for the strikethrough display.
   *  Undefined when there's no discount. */
  originalPrice?: number
  currency: string
  /** True when the product has at least one purchasable SKU. */
  available: boolean
  /** Present only when a card can be added without choosing product options. */
  quickAdd?: {
    skuId: string
    variant: string
    maxQuantity?: number
  }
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
  image?: string
  title?: string
  colorId: string
  sizeId: string
  price: number
  /** Pre-discount list price for this SKU. Undefined when there's no discount. */
  originalPrice?: number
  /** Discount as an integer percentage, e.g. 20 for -20%. */
  discountPercentage?: number
  /** Absolute amount saved vs. the original price. */
  discountAmount?: number
  /** Maximum quantity available for this SKU, when stock is provided. */
  maxQuantity?: number
  available: boolean
}

export interface ProductFeature {
  icon: string
  title: string
  description: string
}

/** A selectable colour option on a best-seller card. `image` swaps the card's
 *  main image when the swatch is hovered/focused. */
export interface ColorSwatch {
  name: string
  hex: string
  image?: string
}

/** Product card enriched for the Best Sellers carousel: colour swatches and an
 *  optional merchandising badge (e.g. "Best Seller", "New Colour"). */
export interface BestSeller extends ProductCard {
  colors?: ColorSwatch[]
  badge?: string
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

export interface ProductVideo {
  id: string
  title: string
  coverImage: string
  url: string
  /** Present for an allowlisted external player; otherwise use native video. */
  embedUrl?: string
  mimeType?: string
  isCover?: boolean
  durationSeconds?: number
  celebrityName?: string
  celebrityMessage?: string
  pinned?: boolean
}

export interface ProductVideoPage {
  videos: ProductVideo[]
  pageCount: number
  totalCount: number
  hasMore: boolean
}

export interface ProductCategoryRef {
  title: string
  slug: string
}

export interface ProductDetail extends ProductCard {
  /** Sanitized full content when the structured description format is unrecognized. */
  descriptionHtml?: string
  category?: ProductCategoryRef
  description: string
  subtitle: string
  images: string[]
  /** Selected-colour photography plus shared gallery images. Keys use canonical option values. */
  galleryImagesByColor?: Record<string, string[]>
  /** Ordered product explanation images, maintained separately from the purchase gallery. */
  detailImages?: ProductDetailImage[]
  colors: ProductColor[]
  sizes: ProductSize[]
  variants: ProductVariant[]
  features: ProductFeature[]
  specGroups: ProductSpecGroup[]
  rating?: ProductRating
  videos: ProductVideo[]
}

export interface ProductDetailImage {
  url: string
  alt: string
  width?: number
  height?: number
}
