import type { Category } from '~~/types/category'
import { mapCategory } from '~~/services/adapters/category.adapter'

export async function useCollectionsIndex() {
  const { data, pending, error, refresh } = await useAsyncData('collections-index', async () =>
    (await getCategories()).map(mapCategory),
  )

  const categories = computed<Category[]>(() => data.value ?? [])
  return { categories, pending, error, refresh }
}
