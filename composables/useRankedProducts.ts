import type { ProductCard } from '~~/types/product'
import type { ShopifyPageInfo } from '~~/services/shopify/catalog'
import { getShopifyBestSellers, getShopifyCollectionProducts, getShopifyProducts, type ShopifyRankingSource } from '~~/services/api/shopify'
import { getBestSellers, getNewArrivals, getOnlyAtOzero } from '~~/services/mock/home-api.mock'
import { mapProductCard } from '~~/services/adapters/product.adapter'
import { orderMockRankedProducts, rankedProductRequest, type RankedProductKind } from '~~/utils/ranked-products'

const PAGE_SIZE = 12
const mockProducts = {
  'best-sellers': getBestSellers,
  'new-arrivals': getNewArrivals,
  'only-at-ozero': getOnlyAtOzero,
}

interface RankedProductsState {
  source: ShopifyRankingSource | 'mock'
  products: ProductCard[]
  pageInfo: ShopifyPageInfo
  loadedPage: number
  totalCount?: number
}

function routePage(value: unknown): number {
  const raw = Array.isArray(value) ? value[0] : value
  const page = Number(raw)
  return Number.isInteger(page) && page > 0 ? page : 1
}

function uniqueProducts(products: ProductCard[]): ProductCard[] {
  const seen = new Set<string>()
  return products.filter((product, index) => {
    const key = product.id ? `id:${product.id}` : product.slug ? `slug:${product.slug}` : `index:${index}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export async function useRankedProducts(kind: RankedProductKind) {
  const route = useRoute()
  const router = useRouter()
  const storefront = useStorefrontMarket()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const page = computed(() => routePage(route.query.page))
  const context = () => ({
    country: storefront.countryCode.value,
    language: storefront.language.value,
  })

  async function fetchPage(market: ReturnType<typeof context>, source?: ShopifyRankingSource, after?: string) {
    if (kind === 'best-sellers') {
      return getShopifyBestSellers(source ? { first: PAGE_SIZE, source, after } : { first: PAGE_SIZE }, market)
    }
    if (kind === 'only-at-ozero') {
      const result = await getShopifyCollectionProducts(kind, { first: PAGE_SIZE, after }, market)
      if (!result && after) throw new Error('Shopify Only at OZERO collection is unavailable')
      return {
        products: result?.products ?? [],
        pageInfo: result?.pageInfo ?? { hasNextPage: false, hasPreviousPage: false },
        source: 'collection' as const,
      }
    }
    const result = await getShopifyProducts({ first: PAGE_SIZE, ...(after ? { after } : {}), ...rankedProductRequest(kind) }, market)
    return { ...result, source: 'products' as const }
  }

  const state = await useAsyncData<RankedProductsState>(
    () => storefront.cacheKey('ranked-products', kind),
    async () => {
      if (useMock) {
        const raw = await mockProducts[kind]()
        const products = orderMockRankedProducts(kind, raw).map(mapProductCard)
        return {
          source: 'mock',
          products,
          totalCount: products.length,
          loadedPage: Math.max(1, Math.ceil(products.length / PAGE_SIZE)),
          pageInfo: { hasNextPage: false, hasPreviousPage: false },
        }
      }

      const targetPage = page.value
      const market = context()

      async function restorePages(first: Awaited<ReturnType<typeof fetchPage>>): Promise<RankedProductsState> {
        const { source } = first
        const products = [...first.products]
        let pageInfo = first.pageInfo
        let loadedPage = 1
        const cursors = new Set<string>()
        while (pageInfo.hasNextPage) {
          const after = pageInfo.endCursor
          if (!after || cursors.has(after)) throw new Error('Shopify ranking pagination did not advance')
          if (loadedPage >= targetPage) break
          cursors.add(after)
          const next = await fetchPage(market, source, after)
          products.push(...next.products)
          pageInfo = next.pageInfo
          loadedPage++
        }
        return { source, products: uniqueProducts(products), pageInfo, loadedPage }
      }

      const first = await fetchPage(market)
      try {
        return await restorePages(first)
      } catch (error) {
        if (kind !== 'best-sellers' || first.source !== 'collection') throw error
        return restorePages(await fetchPage(market, 'products'))
      }
    },
    { watch: [storefront.market] },
  )

  const { data, pending, error, refresh } = state
  const loadingMore = ref(false)
  const loadMoreError = ref<string | null>(null)
  const visiblePage = ref(page.value)
  watch(page, value => { visiblePage.value = value })
  const products = computed(() => (data.value?.products ?? []).slice(0, visiblePage.value * PAGE_SIZE))
  const hasMore = computed(() => Boolean(
    data.value && (page.value < data.value.loadedPage || data.value.pageInfo.hasNextPage),
  ))
  const totalCount = computed(() => {
    if (!data.value) return undefined
    if (data.value.totalCount != null) return data.value.totalCount
    return data.value.pageInfo.hasNextPage ? undefined : data.value.products.length
  })

  async function loadMore() {
    const current = data.value
    if (!current || !hasMore.value || loadingMore.value || pending.value) return
    loadMoreError.value = null
    loadingMore.value = true
    try {
      const nextPage = page.value + 1
      if (nextPage > current.loadedPage && current.source !== 'mock') {
        const after = current.pageInfo.endCursor
        if (!after) throw new Error('Shopify ranking cursor is missing')
        const result = await fetchPage(context(), current.source, after)
        if (data.value !== current || pending.value) return
        if (result.pageInfo.hasNextPage && (!result.pageInfo.endCursor || result.pageInfo.endCursor === after)) {
          throw new Error('Shopify ranking pagination did not advance')
        }
        data.value = {
          ...current,
          products: uniqueProducts([...current.products, ...result.products]),
          pageInfo: result.pageInfo,
          loadedPage: nextPage,
        }
      }
      visiblePage.value = nextPage
      await router.push({ query: { ...route.query, page: String(nextPage) } })
    } catch {
      loadMoreError.value = "We couldn't load more products. Please try again."
    } finally {
      loadingMore.value = false
    }
  }

  return {
    products,
    totalCount,
    hasMore,
    pending,
    loadingMore,
    loadMoreError,
    error,
    refresh,
    loadMore,
  }
}
