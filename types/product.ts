export interface ProductCard {
  id: string
  slug: string
  title: string
  image: string
  price: number
  currency: string
}

export interface ProductDetail extends ProductCard {
  description: string
}
