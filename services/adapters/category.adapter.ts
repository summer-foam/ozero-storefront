import type { Category } from '~~/types/category'

export function mapCategory(raw: any): Category {
  return {
    id: String(raw?.id ?? ''),
    slug: String(raw?.keyName ?? raw?.slug ?? raw?.id ?? ''),
    title: String(raw?.name ?? raw?.title ?? '')
  }
}
