import type { HomeHero } from '~~/types/cms-section'
import type { ProductCard, BestSeller } from '~~/types/product'
import type { Category } from '~~/types/category'

const EMPTY_HERO: HomeHero = {
  eyebrow: '',
  title: '',
  subtitle: '',
  imageSrc: '',
  primaryCta: { label: 'Shop Now', to: '/collections' },
  secondaryCta: { label: 'Explore All', to: '/collections' }
}

/**
 * Loads everything the homepage renders from the data layer: hero + product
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
      hero: mapped.hero,
      products: mapped.products,
      categories: categories.map(mapCategory),
      bestSellers: bestSellers.map(mapBestSeller),
      newArrivals: newArrivals.map(mapProductCard)
    }
  })

  const hero = computed<HomeHero>(() => data.value?.hero ?? EMPTY_HERO)
  const products = computed<ProductCard[]>(() => data.value?.products ?? [])
  const categories = computed<Category[]>(() => data.value?.categories ?? [])
  const bestSellers = computed<BestSeller[]>(() => data.value?.bestSellers ?? [])
  const newArrivals = computed<ProductCard[]>(() => data.value?.newArrivals ?? [])

  return { hero, products, categories, bestSellers, newArrivals, pending, error, refresh }
}
