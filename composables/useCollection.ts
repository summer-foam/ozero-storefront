import type { Ref } from 'vue'
import { findCategoryBySlug, mapCategory } from '~~/services/adapters/category.adapter'
import { mapSpecData } from '~~/services/adapters/spec.adapter'
import { mapCollectionResult } from '~~/services/adapters/collection.adapter'
import { parseFilters, filtersToQuery, filtersToBody } from '~~/utils/collection-filters'
import type { CollectionFilters, CollectionResult } from '~~/types/collection'
import type { ProductCard } from '~~/types/product'

const PAGE_SIZE = 12
const PAGE_REQUEST_CONCURRENCY = 4

interface CollectionState extends CollectionResult {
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

export function useCollection(slug: Ref<string>) {
  const route = useRoute()
  const router = useRouter()

  const filters = computed(() => parseFilters(route.query))
  const filterKey = computed(() => JSON.stringify(filtersToQuery({ ...filters.value, page: 1 })))

  const { data: metaData } = useAsyncData(
    () => `collection-meta-${slug.value}`,
    async () => {
      const [cats, specs] = await Promise.all([getCategories(), getSpecs()])
      const categories = cats.map(mapCategory)
      return { category: findCategoryBySlug(categories, slug.value), spec: mapSpecData(specs) }
    },
    { watch: [slug] },
  )

  async function fetchPage(filter: CollectionFilters, pageIndex: number) {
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

  const { data: result, pending, error, refresh } = useAsyncData<CollectionState>(
    () => `collection-products-${slug.value}-${filterKey.value}`,
    async () => {
      const filter = filters.value
      const first = await fetchPage(filter, 1)
      const targetPage = filter.inStockOnly
        ? first.pageCount
        : Math.min(filter.page, Math.max(first.pageCount, 1))
      const remaining = targetPage > 1
        ? await fetchPageRange(filter, 2, targetPage)
        : []
      const pages = [first, ...remaining]
      const collected = uniqueProducts(pages.flatMap(page => page.products))
      const products = filter.inStockOnly ? collected.filter(product => product.available) : collected
      const totalCount = filter.inStockOnly ? products.length : first.totalCount
      const pageCount = filter.inStockOnly ? Math.ceil(totalCount / PAGE_SIZE) : first.pageCount

      return {
        products,
        totalCount,
        pageCount,
        banner: first.banner,
        loadedServerPage: targetPage,
      }
    },
    { watch: [slug, filterKey] },
  )

  const loadingMore = ref(false)
  const category = computed(() => metaData.value?.category ?? null)
  const spec = computed(() => metaData.value?.spec ?? { facets: [], maxPrice: 0 })
  const products = computed(() => (result.value?.products ?? []).slice(0, filters.value.page * PAGE_SIZE))
  const totalCount = computed(() => result.value?.totalCount ?? 0)
  const pageCount = computed(() => result.value?.pageCount ?? 0)
  const banner = computed(() => result.value?.banner)
  const hasMore = computed(() => filters.value.page < pageCount.value)

  function update(partial: Partial<CollectionFilters>) {
    const next: CollectionFilters = { ...filters.value, ...partial }
    if (!('page' in partial)) next.page = 1
    return router.push({ query: filtersToQuery(next) })
  }

  async function loadMore() {
    if (!hasMore.value || loadingMore.value || !result.value) return
    const nextPage = filters.value.page + 1
    loadingMore.value = true
    try {
      if (!filters.value.inStockOnly && nextPage > result.value.loadedServerPage) {
        const next = await fetchPage(filters.value, nextPage)
        result.value = {
          ...result.value,
          products: uniqueProducts([...result.value.products, ...next.products]),
          totalCount: next.totalCount,
          pageCount: next.pageCount,
          banner: result.value.banner ?? next.banner,
          loadedServerPage: nextPage,
        }
      }
      await update({ page: nextPage })
    } finally {
      loadingMore.value = false
    }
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
    error,
    refresh,
    update,
    loadMore,
  }
}
