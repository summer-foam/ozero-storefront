import type { Ref } from 'vue'
import { mapSearchResult } from '~~/services/adapters/search.adapter'
import { searchShopifyProducts } from '~~/services/api/shopify'
import type { SearchResult } from '~~/types/search'
import { normalizeSearchKeyword, normalizeSearchPage } from '~~/utils/search'

const PAGE_SIZE = 12
const MAX_ACCUMULATED_PAGES = 50
const INITIAL_ERROR = 'Unable to load search results.'
const APPEND_ERROR = 'Unable to load more results.'

interface AccumulatedSearchResult extends SearchResult {
  appendError?: string
  keywordKey: string
  marketKey: string
  loadedPage: number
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
  const storefront = useStorefrontMarket()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const { searchProducts } = createSearchApi()
  const page = computed(() => Math.min(normalizeSearchPage(route.query.page), MAX_ACCUMULATED_PAGES))
  const marketKey = computed(() => storefront.cacheKey('search-results'))
  const normalizedKeyword = computed(() => normalizeSearchKeyword(keyword.value))

  const { data, pending, error, refresh } = useAsyncData(
    () => `${marketKey.value}:${normalizedKeyword.value}:${page.value}`,
    async (): Promise<AccumulatedSearchResult> => {
      const requestKeyword = normalizedKeyword.value
      const requestMarket = marketKey.value
      const requestedPage = page.value
      const mappedPages: SearchResult[] = []
      let appendError = ''
      let firstPageCount: number | undefined
      let loadedPage = 0

      if (!useMock) {
        const loaded = await searchShopifyProducts(requestKeyword, {
          first: Math.min(requestedPage * PAGE_SIZE, 250),
        }, {
          country: storefront.countryCode.value,
          language: storefront.language.value,
        })
        return {
          keywordKey: requestKeyword,
          marketKey: requestMarket,
          loadedPage: requestedPage,
          products: loaded.products,
          totalCount: loaded.products.length,
          pageCount: loaded.pageInfo.hasNextPage ? requestedPage + 1 : requestedPage,
          blogPosts: [],
        }
      }

      for (let pageIndex = 1; pageIndex <= requestedPage; pageIndex += 1) {
        try {
          const raw = await searchProducts({
            keyWord: requestKeyword,
            pageIndex,
            pageSize: PAGE_SIZE,
          })
          const mapped = mapSearchResult(raw)
          mappedPages.push(mapped)
          loadedPage = pageIndex
          firstPageCount ??= mapped.pageCount
          if (pageIndex >= firstPageCount) break
        } catch (cause) {
          if (pageIndex === 1) {
            console.error('[search results] initial request failed', cause)
            throw cause
          }
          console.error('[search results] later page request failed', cause)
          appendError = APPEND_ERROR
          break
        }
      }

      const last = mappedPages[mappedPages.length - 1]
      const eventId = mappedPages.map(result => result.eventId).find((value): value is string => Boolean(value))
      return {
        keywordKey: requestKeyword,
        marketKey: requestMarket,
        loadedPage,
        products: uniqueProducts(mappedPages),
        totalCount: last?.totalCount ?? 0,
        pageCount: last?.pageCount ?? 0,
        blogPosts: mappedPages.flatMap(result => result.blogPosts),
        ...(eventId ? { eventId } : {}),
        ...(appendError ? { appendError } : {}),
      }
    },
    { watch: [keyword, page, storefront.market] },
  )

  const activeData = computed(() => {
    const result = data.value
    return result?.keywordKey === normalizedKeyword.value && result.marketKey === marketKey.value
      ? result
      : undefined
  })
  const products = computed(() => activeData.value?.products ?? [])
  const totalCount = computed(() => activeData.value?.totalCount ?? 0)
  const pageCount = computed(() => activeData.value?.pageCount ?? 0)
  const blogPosts = computed(() => activeData.value?.blogPosts ?? [])
  const eventId = computed(() => activeData.value?.eventId)
  const initialError = computed(() => error.value ? INITIAL_ERROR : '')
  const appendError = computed(() => activeData.value?.appendError ?? '')
  const hasMore = computed(() =>
    (activeData.value?.loadedPage ?? 0) < Math.min(pageCount.value, MAX_ACCUMULATED_PAGES),
  )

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
