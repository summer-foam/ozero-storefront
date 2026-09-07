import type { HomeHero } from '~~/types/cms-section'
import type { ProductCard, BestSeller } from '~~/types/product'
import type { Category } from '~~/types/category'
import { mapShopifyCollectionToCategory } from '~~/services/adapters/shopify-collection.adapter'
import {
  getShopifyCollections,
  getShopifyProducts,
} from '~~/services/api/shopify'

/**
 * Loads everything the homepage renders from the data layer: hero slides + product
 * grid from the Home endpoint and the category tiles from the Category endpoint.
 * Both run through adapters, so pages/components never see backend fields.
 */
export async function useHomePage() {
  const storefront = useStorefrontMarket()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const { data, pending, error, refresh } = await useAsyncData(() => storefront.cacheKey('home-page'), async () => {
    if (!useMock) {
      const context = {
        country: storefront.countryCode.value,
        language: storefront.language.value,
      }
      const [bestSellers, newArrivals, collections] = await Promise.all([
        getShopifyProducts({ first: 8, sortKey: 'BEST_SELLING' }, context),
        getShopifyProducts({ first: 8, sortKey: 'CREATED_AT', reverse: true }, context),
        getShopifyCollections({ first: 12 }, context),
      ])
      return {
        slides: [],
        products: bestSellers.products,
        categories: collections.collections.map(mapShopifyCollectionToCategory),
        bestSellers: bestSellers.products,
        newArrivals: newArrivals.products,
      }
    }

    const [home, categories, bestSellers, newArrivals] = await Promise.all([
      getHomeData(),
      getCategories(),
      getBestSellers(),
      getNewArrivals()
    ])
    const mapped = mapHomeData(home)
    return {
      slides: mapped.slides,
      products: mapped.products,
      categories: categories.map(mapCategory),
      bestSellers: bestSellers.map(mapBestSeller),
      newArrivals: newArrivals.map(mapProductCard)
    }
  }, { watch: [storefront.market] })

  const heroSlides = computed<HomeHero[]>(() => data.value?.slides ?? [])
  const products = computed<ProductCard[]>(() => data.value?.products ?? [])
  const categories = computed<Category[]>(() => data.value?.categories ?? [])
  const bestSellers = computed<BestSeller[]>(() => data.value?.bestSellers ?? [])
  const newArrivals = computed<ProductCard[]>(() => data.value?.newArrivals ?? [])

  return { heroSlides, products, categories, bestSellers, newArrivals, pending, error, refresh }
}
