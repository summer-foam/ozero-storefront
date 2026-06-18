import type { HomeHero } from '~~/types/cms-section'
import type { ProductCard, BestSeller } from '~~/types/product'
import type { Category } from '~~/types/category'

/**
 * Loads everything the homepage renders from the data layer: hero slides + product
 * grid from the Home endpoint and the category tiles from the Category endpoint.
 * Both run through adapters, so pages/components never see backend fields.
 */
export async function useHomePage() {
  const { data, pending, error, refresh } = await useAsyncData('home-page', async () => {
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
  })

  const heroSlides = computed<HomeHero[]>(() => data.value?.slides ?? [])
  const products = computed<ProductCard[]>(() => data.value?.products ?? [])
  const categories = computed<Category[]>(() => data.value?.categories ?? [])
  const bestSellers = computed<BestSeller[]>(() => data.value?.bestSellers ?? [])
  const newArrivals = computed<ProductCard[]>(() => data.value?.newArrivals ?? [])

  return { heroSlides, products, categories, bestSellers, newArrivals, pending, error, refresh }
}
