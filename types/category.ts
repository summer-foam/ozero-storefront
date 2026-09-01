export interface Category {
  id: string
  slug: string
  title: string
  description?: string
  image?: string
  productCount?: number
  children?: Category[]
}
