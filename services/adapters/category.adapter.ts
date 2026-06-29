import type { Category } from '~~/types/category'

export interface RawCategory {
  id?: number | string
  keyName?: string
  slug?: string
  name?: string
  title?: string
  seoDescription?: string
  imageUrl?: string | null
  productCount?: number
}

export function mapCategory(raw?: RawCategory): Category {
  return {
    id: String(raw?.id ?? ''),
    slug: String(raw?.keyName ?? raw?.slug ?? raw?.id ?? ''),
    title: String(raw?.name ?? raw?.title ?? ''),
    description: raw?.seoDescription ? String(raw.seoDescription) : undefined,
    image: raw?.imageUrl ? String(raw.imageUrl) : undefined,
    productCount: typeof raw?.productCount === 'number' ? raw.productCount : undefined
  }
}
