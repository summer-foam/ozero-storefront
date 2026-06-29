import type { Ref } from 'vue'
import { mapCategory } from '~~/services/adapters/category.adapter'
import { mapSpecData } from '~~/services/adapters/spec.adapter'
import { mapCollectionResult } from '~~/services/adapters/collection.adapter'
import { parseFilters, filtersToQuery, filtersToBody } from '~~/utils/collection-filters'
import type { CollectionFilters } from '~~/types/collection'

const PAGE_SIZE = 12

export function useCollection(slug: Ref<string>) {
  const route = useRoute()
  const router = useRouter()

  const filters = computed(() => parseFilters(route.query))

  // Category meta + filter facets depend only on the slug, not on filters.
  const { data: metaData } = useAsyncData(
    () => `collection-meta-${slug.value}`,
    async () => {
      const [cats, specs] = await Promise.all([getCategories(), getSpecs()])
      const category = cats.map(mapCategory).find(c => c.slug === slug.value) ?? null
      return { category, spec: mapSpecData(specs) }
    },
    { watch: [slug] },
  )

  // Products depend on slug + the full filter set (query string).
  const { data: result, pending, error, refresh } = useAsyncData(
    () => `collection-products-${slug.value}-${JSON.stringify(route.query)}`,
    async () => {
      const f = filters.value
      // Fetch pages 1..page and concat so Load-More accumulates and deep-links
      // (?page=3) hydrate the full list on first paint.
      // TODO(perf): once on the live API, switch to client-side append to avoid
      // re-fetching earlier pages on each Load-More.
      const responses = await Promise.all(
        Array.from({ length: f.page }, (_, i) =>
          getCategoryProducts(filtersToBody(f, slug.value, PAGE_SIZE, i + 1)),
        ),
      )
      const mapped = responses.map(mapCollectionResult)
      const last = mapped[mapped.length - 1]
      return {
        products: mapped.flatMap(m => m.products),
        totalCount: last?.totalCount ?? 0,
        pageCount: last?.pageCount ?? 0,
      }
    },
    { watch: [filters] },
  )

  const category = computed(() => metaData.value?.category ?? null)
  const spec = computed(() => metaData.value?.spec ?? { facets: [], maxPrice: 0 })
  const allProducts = computed(() => result.value?.products ?? [])
  const products = computed(() =>
    filters.value.inStockOnly ? allProducts.value.filter(product => product.available) : allProducts.value,
  )
  const totalCount = computed(() => filters.value.inStockOnly ? products.value.length : result.value?.totalCount ?? 0)
  const pageCount = computed(() => result.value?.pageCount ?? 0)
  const hasMore = computed(() => filters.value.page < pageCount.value)

  function update(partial: Partial<CollectionFilters>) {
    const next: CollectionFilters = { ...filters.value, ...partial }
    // Any non-page change resets pagination to page 1.
    if (!('page' in partial)) next.page = 1
    router.push({ query: filtersToQuery(next) })
  }

  function loadMore() {
    if (hasMore.value) update({ page: filters.value.page + 1 })
  }

  return { category, spec, filters, products, totalCount, pageCount, hasMore, pending, error, refresh, update, loadMore }
}
