import type { ShopifyHomeFeaturedCollectionMetaobject } from '~~/services/shopify/content'
import { mapShopifyCollectionToCategory } from '~~/services/adapters/shopify-collection.adapter'
import type { Category } from '~~/types/category'

function fieldValue(field?: { value?: string | null } | null): string {
  return String(field?.value ?? '').trim()
}

function sortOrder(entry: ShopifyHomeFeaturedCollectionMetaobject): number {
  const rawValue = fieldValue(entry.sortOrder)
  if (!rawValue) return Number.POSITIVE_INFINITY
  const value = Number(rawValue)
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY
}

export function mapShopifyHomeFeaturedCollections(
  entries: ShopifyHomeFeaturedCollectionMetaobject[],
): Category[] {
  const seen = new Set<string>()

  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((left, right) => sortOrder(left.entry) - sortOrder(right.entry) || left.index - right.index)
    .flatMap(({ entry }) => {
      const collection = entry.collection?.reference
      const id = String(collection?.id ?? '').trim()
      const handle = String(collection?.handle ?? '').trim()
      const title = String(collection?.title ?? '').trim()
      const identity = id || handle

      if (!identity || !handle || !title || seen.has(identity)) return []
      seen.add(identity)
      return [mapShopifyCollectionToCategory(collection)]
    })
}
