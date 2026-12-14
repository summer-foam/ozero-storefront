import { marketSwitchPath } from '~~/utils/market-path'
import type { Ref } from 'vue'
import { findCategoryBySlug, mapCategory } from '~~/services/adapters/category.adapter'
import { mapShopifyCollectionToCategory } from '~~/services/adapters/shopify-collection.adapter'
import { mapSpecData } from '~~/services/adapters/spec.adapter'
import { mapCollectionResult } from '~~/services/adapters/collection.adapter'
import { getShopifyCollectionByHandle } from '~~/services/api/shopify'
import { normalizeShopifySpecMap, toShopifyCollectionFilters } from '~~/services/adapters/shopify-spec.adapter'
import { parseFilters, filtersToQuery, filtersToBody } from '~~/utils/collection-filters'
import type { CollectionFilters, CollectionResult } from '~~/types/collection'
import type { ProductCard } from '~~/types/product'
import { resolveStorefrontCollection } from '~~/config/storefront-collections'

const PAGE_SIZE = 12
const PAGE_REQUEST_CONCURRENCY = 4

function shopifySort(sort: CollectionFilters['sort']) {
  if (sort === 'best-selling') return { sortKey: 'BEST_SELLING' as const }
  if (sort === 'newest') return { sortKey: 'CREATED' as const, reverse: true }
  return {}
}

interface CollectionPage extends CollectionResult {
  endCursor?: string | null
}

interface CollectionState extends CollectionPage {
  loadedServerPage: number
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

export async function useCollection(slug: Ref<string>) {
  const route = useRoute()
  const router = useRouter()
  const storefront = useStorefrontMarket()

  const resettingMarket = ref(false)
  let listGeneration = 0
  watch(storefront.market, () => {
    listGeneration++
    const nextPath = marketSwitchPath(route.fullPath, storefront.locale.value)
    if (nextPath === route.fullPath) return
    resettingMarket.value = true
    void router.replace(nextPath).finally(() => { resettingMarket.value = false })
  }, { flush: 'sync' })
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const filters = computed(() => {
    const parsed = parseFilters(resettingMarket.value ? {} : route.query)
    return useMock ? parsed : { ...parsed, specs: normalizeShopifySpecMap(parsed.specs) }
  })
  const filterKey = computed(() => JSON.stringify(filtersToQuery({ ...filters.value, page: 1 })))
  const shopifyContext = () => ({
    country: storefront.countryCode.value,
    language: storefront.language.value,
  })

  const metaKey = computed(() => storefront.cacheKey('collection-meta', slug.value))
  const metaRequest = useAsyncData(
    metaKey,
    async () => {
      if (!useMock) {
        const key = metaKey.value
        const result = await getShopifyCollectionByHandle(slug.value, { first: 1 }, shopifyContext())
        return {
          key,
          category: result.collection.title
            ? mapShopifyCollectionToCategory({
                handle: result.collection.handle,
                title: result.collection.title,
                description: result.collection.description,
                image: result.collection.image ? { url: result.collection.image } : undefined,
              })
            : null,
          spec: result.spec,
        }
      }
      const [cats, specs] = await Promise.all([getCategories(), getSpecs()])
      const categories = cats.map(mapCategory)
      const category = findCategoryBySlug(categories, slug.value)
        ?? resolveStorefrontCollection(slug.value)
      return { key: metaKey.value, category, spec: mapSpecData(specs) }
    },
    { watch: [slug, storefront.market] },
  )
  const metaData = metaRequest.data
  const shopifyFacets = computed(() => metaData.value?.key === metaKey.value ? metaData.value?.spec.facets : undefined)
  const specOptionKey = computed(() => !useMock && filters.value.specs['5']?.length
    && shopifyFacets.value?.some(facet => facet.id === '5' && facet.optionName === 'Colour') ? 'Colour:Size' : 'Color:Size')
  const initialSpecOptionKey = specOptionKey.value

  async function fetchPage(filter: CollectionFilters, pageIndex: number, after?: string | null, handle = slug.value, context = shopifyContext(), facets = shopifyFacets.value ?? []): Promise<CollectionPage> {
    if (!useMock) {
      const result = await getShopifyCollectionByHandle(handle, {
        first: PAGE_SIZE,
        ...(after ? { after } : {}),
        filters: toShopifyCollectionFilters(filter, facets),
        ...shopifySort(filter.sort),
      }, context)
      if (result.pageInfo.hasNextPage && (!result.pageInfo.endCursor || result.pageInfo.endCursor === after)) {
        throw new Error('Shopify collection pagination did not advance')
      }
      return {
        products: result.products,
        totalCount: result.totalCount,
        pageCount: Math.ceil(result.totalCount / PAGE_SIZE),
        endCursor: result.pageInfo.endCursor,
        ...(result.collection.image ? { banner: result.collection.image } : {}),
      }
    }
    return mapCollectionResult(
      await getCategoryProducts(filtersToBody(filter, slug.value, PAGE_SIZE, pageIndex)),
    )
  }

  async function fetchPageRange(filter: CollectionFilters, from: number, to: number) {
    const pages: CollectionResult[] = []
    for (let start = from; start <= to; start += PAGE_REQUEST_CONCURRENCY) {
      const end = Math.min(to, start + PAGE_REQUEST_CONCURRENCY - 1)
      pages.push(...await Promise.all(
        Array.from({ length: end - start + 1 }, (_, index) => fetchPage(filter, start + index)),
      ))
    }
    return pages
  }

  const resultRequest = useAsyncData<CollectionState>(
    () => storefront.cacheKey('collection-products', slug.value, filterKey.value),
    async () => {
      const filter = filters.value
      const handle = slug.value
      const context = shopifyContext()
      const facets = shopifyFacets.value ?? []
      const first = await fetchPage(filter, 1, undefined, handle, context, facets)
      const targetPage = useMock && filter.inStockOnly
        ? first.pageCount
        : Math.min(filter.page, Math.max(first.pageCount, 1))
      const remaining: CollectionPage[] = []
      if (!useMock) {
        let cursor = first.endCursor
        for (let page = 2; page <= targetPage; page++) {
          if (!cursor) throw new Error('Shopify collection cursor is missing')
          const next = await fetchPage(filter, page, cursor, handle, context, facets)
          remaining.push(next)
          cursor = next.endCursor
        }
      } else if (targetPage > 1) remaining.push(...await fetchPageRange(filter, 2, targetPage))
      const pages = [first, ...remaining]
      const collected = uniqueProducts(pages.flatMap(page => page.products))
      const localAvailability = useMock && filter.inStockOnly
      const products = localAvailability ? collected.filter(product => product.available) : collected
      const totalCount = localAvailability ? products.length : first.totalCount
      const pageCount = localAvailability ? Math.ceil(totalCount / PAGE_SIZE) : first.pageCount

      return {
        products,
        totalCount,
        pageCount,
        banner: first.banner,
        loadedServerPage: targetPage,
        endCursor: pages.at(-1)?.endCursor,
      }
    },
    { watch: [slug, filterKey, storefront.market, specOptionKey] },
  )

  const [metaState, resultState] = await Promise.all([metaRequest, resultRequest])
  // Async data watches run on the client. Correct an alternate option before SSR renders.
  if (import.meta.server && initialSpecOptionKey !== specOptionKey.value) await resultState.refresh()
  const { pending: metaPending, error: metaError } = metaState
  const { data: result, pending: resultPending, error: resultError } = resultState

  const loadingMore = ref(false)
  const loadMoreError = ref<string | null>(null)
  const category = computed(() => metaData.value?.category ?? null)
  const spec = computed(() => metaData.value?.spec ?? { facets: [], maxPrice: 0 })
  const products = computed(() => (result.value?.products ?? []).slice(0, filters.value.page * PAGE_SIZE))
  const totalCount = computed(() => result.value?.totalCount ?? 0)
  const pageCount = computed(() => result.value?.pageCount ?? 0)
  const banner = computed(() => result.value?.banner)
  const hasMore = computed(() => filters.value.page < pageCount.value)
  const pending = computed(() => metaPending.value || resultPending.value)
  const error = computed(() => metaError.value ?? resultError.value)

  watch([slug, filterKey, storefront.market, specOptionKey], () => {
    listGeneration++
    loadMoreError.value = null
    loadingMore.value = false
  }, { flush: 'sync' })

  function update(partial: Partial<CollectionFilters>) {
    const next: CollectionFilters = { ...filters.value, ...partial }
    if (!('page' in partial)) next.page = 1
    return router.push({ query: filtersToQuery(next) })
  }

  async function loadMore() {
    if (!hasMore.value || loadingMore.value || !result.value) return
    const nextPage = filters.value.page + 1
    const requestGeneration = listGeneration
    const requestKey = storefront.cacheKey('collection-products', slug.value, filterKey.value)
    const isCurrent = () => requestGeneration === listGeneration && requestKey === storefront.cacheKey('collection-products', slug.value, filterKey.value)
    loadMoreError.value = null
    loadingMore.value = true
    try {
      if ((!useMock || !filters.value.inStockOnly) && nextPage > result.value.loadedServerPage) {
        const next = await fetchPage(filters.value, nextPage, result.value.endCursor)
        if (!isCurrent() || !result.value) return
        result.value = {
          ...result.value,
          products: uniqueProducts([...result.value.products, ...next.products]),
          totalCount: next.totalCount,
          pageCount: next.pageCount,
          banner: result.value.banner ?? next.banner,
          loadedServerPage: nextPage,
          endCursor: next.endCursor,
        }
      }
      if (isCurrent()) await update({ page: nextPage })
    } catch {
      if (isCurrent()) loadMoreError.value = "We couldn't load more products. Please try again."
    } finally {
      if (isCurrent()) loadingMore.value = false
    }
  }

  async function refresh() {
    loadMoreError.value = null
    await Promise.all([metaState.refresh(), resultState.refresh()])
  }

  return {
    category,
    spec,
    filters,
    products,
    totalCount,
    pageCount,
    banner,
    hasMore,
    pending,
    loadingMore,
    loadMoreError,
    error,
    refresh,
    update,
    loadMore,
  }
}
