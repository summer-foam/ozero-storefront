export interface ProductCard {
  id: string
  slug: string
  title: string
  image: string
  /** Optional alternate shot, revealed on hover (Satisfy-style image swap). */
  hoverImage?: string
  price: number
  currency: string
}

export interface ProductDetail extends ProductCard {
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
