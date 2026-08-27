import type { Ref } from 'vue'
import { mapSearchResult } from '~~/services/adapters/search.adapter'
import type { SearchResult } from '~~/types/search'
import { normalizeCurrencyCode } from '~~/utils/price'
import { normalizeSearchKeyword, normalizeSearchPage } from '~~/utils/search'

const PAGE_SIZE = 12
const FALLBACK_ERROR = 'Unable to load search results.'

interface AccumulatedSearchResult extends SearchResult {
  appendError?: string
}

function readableError(error: unknown) {
  return error instanceof Error && error.message ? error.message : FALLBACK_ERROR
}

function uniqueProducts(results: SearchResult[]) {
  const seen = new Set<string>()
  return results.flatMap(result => result.products).filter((product, index) => {
    const key = product.id ? `id:${product.id}` : product.slug ? `slug:${product.slug}` : `index:${index}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function useSearchResults(keyword: Ref<string>) {
  const route = useRoute()
  const router = useRouter()
  const { currency } = useCurrency()
  const page = computed(() => normalizeSearchPage(route.query.page))
  const currencyKey = computed(() => normalizeCurrencyCode(currency.value))
  const normalizedKeyword = computed(() => normalizeSearchKeyword(keyword.value))

  const { data, pending, error, refresh } = useAsyncData(
    () => `search-results-${normalizedKeyword.value}-${page.value}-${currencyKey.value}`,
    async (): Promise<AccumulatedSearchResult> => {
      const mappedPages: SearchResult[] = []
      let appendError = ''

      for (let pageIndex = 1; pageIndex <= page.value; pageIndex += 1) {
        try {
          const raw = await searchProducts({
            keyWord: keyword.value,
            pageIndex,
            pageSize: PAGE_SIZE,
          }, currencyKey.value)
          mappedPages.push(mapSearchResult(raw))
        } catch (cause) {
          if (pageIndex === 1) throw cause
          appendError = readableError(cause)
          break
        }
      }

      const last = mappedPages[mappedPages.length - 1]
      const eventId = mappedPages.map(result => result.eventId).find((value): value is string => Boolean(value))
      return {
        products: uniqueProducts(mappedPages),
        totalCount: last?.totalCount ?? 0,
        pageCount: last?.pageCount ?? 0,
        blogPosts: mappedPages.flatMap(result => result.blogPosts),
        ...(eventId ? { eventId } : {}),
        ...(appendError ? { appendError } : {}),
      }
    },
    { watch: [keyword, page, currency] },
  )

  const products = computed(() => data.value?.products ?? [])
  const totalCount = computed(() => data.value?.totalCount ?? 0)
  const pageCount = computed(() => data.value?.pageCount ?? 0)
  const blogPosts = computed(() => data.value?.blogPosts ?? [])
  const eventId = computed(() => data.value?.eventId)
  const initialError = computed(() => error.value ? readableError(error.value) : '')
  const appendError = computed(() => data.value?.appendError ?? '')
  const hasMore = computed(() => page.value < pageCount.value)

  function loadMore() {
    if (!hasMore.value) return
    router.push({ query: { ...route.query, page: String(page.value + 1) } })
  }

  function retry() {
    return refresh()
  }

  return {
    products,
    totalCount,
    pageCount,
    blogPosts,
    eventId,
    page,
    pending,
    initialError,
    appendError,
    hasMore,
    loadMore,
    retry,
  }
}
