import type { Category } from '~~/types/category'

export interface ShopifyCollectionSummary {
  id?: string | null
  handle?: string | null
  title?: string | null
  description?: string | null
  image?: { url?: string | null } | null
}

export function mapShopifyCollectionToCategory(collection?: ShopifyCollectionSummary | null): Category {
  return {
    id: String(collection?.id ?? ''),
    slug: String(collection?.handle ?? ''),
    title: String(collection?.title ?? ''),
    description: collection?.description ? String(collection.description) : undefined,
    image: collection?.image?.url ? String(collection.image.url) : undefined,
  }
}
