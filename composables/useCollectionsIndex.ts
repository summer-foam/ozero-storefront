import type { Category } from '~~/types/category'
import { mapCategory } from '~~/services/adapters/category.adapter'
import { mapShopifyCollectionToCategory } from '~~/services/adapters/shopify-collection.adapter'
import { getShopifyCollections } from '~~/services/api/shopify'

export async function useCollectionsIndex() {
  const storefront = useStorefrontMarket()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const { data, pending, error, refresh } = await useAsyncData(() => storefront.cacheKey('collections-index'), async () =>
    useMock
      ? (await getCategories()).map(mapCategory)
      : (await getShopifyCollections({ first: 50 }, {
          country: storefront.countryCode.value,
          language: storefront.language.value,
        })).collections.map(mapShopifyCollectionToCategory),
    { watch: [storefront.market] },
  )

  const categories = computed<Category[]>(() => data.value ?? [])
  return { categories, pending, error, refresh }
}
