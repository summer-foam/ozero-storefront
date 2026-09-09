import type { Ref } from 'vue'
import { searchShopifyProducts, type ShopifySearchResponse } from '~~/services/api/shopify'
import type { BlogPostSummary } from '~~/types/blog'
import { normalizeSearchKeyword, normalizeSearchPage } from '~~/utils/search'

const PAGE_SIZE = 12
const MAX_RESTORE_PAGES = 50

interface SearchSession {
  key: string
  pages: ShopifySearchResponse[]
  initialError: string
  appendError: string
}

/** Page-local cursor ledger. Nuxt serializes the successful pages for hydration. */
export function useShopifySearchResults(keyword: Ref<string>) {
  const route = useRoute()
  const router = useRouter()
  const storefront = useStorefrontMarket()
  const normalizedKeyword = computed(() => normalizeSearchKeyword(keyword.value))
  const key = computed(() => JSON.stringify([
    'shopify-search', normalizedKeyword.value, storefront.countryCode.value,
    storefront.language.value, storefront.currency.value,
  ]))
  const interactiveDepth = ref(MAX_RESTORE_PAGES)
  const resetting = ref(false)
  const page = computed(() => resetting.value ? 1 : Math.min(normalizeSearchPage(route.query.page), interactiveDepth.value))
  const session = shallowRef<SearchSession>()
  const navigating = ref(false)
  let generation = 0
  onScopeDispose(() => { generation++ })

  watch(key, () => {
    generation++
    session.value = undefined
    interactiveDepth.value = MAX_RESTORE_PAGES
    resetting.value = true
    const { page: _page, ...query } = route.query
    void router.replace({ query }).finally(() => { resetting.value = false })
  }, { flush: 'sync' })

  const { data, pending: requestPending, refresh } = useAsyncData(
    key,
    async (): Promise<SearchSession> => {
      const requestKey = key.value
      const requestGeneration = ++generation
      const target = page.value
      const requestKeyword = normalizedKeyword.value
      const context = { country: storefront.countryCode.value, language: storefront.language.value }
      const pages = session.value?.key === requestKey ? [...session.value.pages] : []
      const result: SearchSession = { key: requestKey, pages, initialError: '', appendError: '' }
      const isCurrent = () => generation === requestGeneration && key.value === requestKey
      const publish = () => {
        if (isCurrent()) session.value = { ...result, pages: [...pages] }
      }
      publish()

      while (pages.length < target) {
        const previous = pages.at(-1)
        if (previous && !previous.pageInfo.hasNextPage) break
        try {
          const after = previous?.pageInfo.endCursor
          if (previous && !after) throw new Error('Search response has no next cursor')
          const loaded = await searchShopifyProducts(requestKeyword, {
            first: PAGE_SIZE,
            ...(after ? { after } : {}),
          }, context)
          if (!isCurrent()) return result
          if (loaded.pageInfo.hasNextPage && (!loaded.pageInfo.endCursor
            || pages.some(item => item.pageInfo.endCursor === loaded.pageInfo.endCursor))) {
            throw new Error('Search response cursor did not advance')
          }
          pages.push(loaded)
          publish()
        } catch (cause) {
          if (!isCurrent()) return result
          if (pages.length) result.appendError = 'Unable to load more results.'
          else result.initialError = 'Unable to load search results.'
          console.error(`[search results] ${pages.length ? 'later page' : 'initial'} request failed`, cause)
          publish()
          break
        }
      }
      return result
    },
    { watch: [page], dedupe: 'cancel' },
  )

  // On hydration the handler does not run: restore its serialized cursor ledger.
  watch(data, (value) => {
    if (value?.key === key.value && !session.value) session.value = value
  }, { immediate: true, flush: 'sync' })

  const active = computed(() => session.value?.key === key.value ? session.value : undefined)
  const visiblePages = computed(() => active.value?.pages.slice(0, page.value) ?? [])
  const products = computed(() => {
    const seen = new Set<string>()
    return visiblePages.value.flatMap(item => item.products).filter((product) => {
      const id = product.id || product.slug
      if (seen.has(id)) return false
      seen.add(id)
      return true
    })
  })
  const totalCount = computed(() => visiblePages.value.at(-1)?.totalCount ?? 0)
  const hasMore = computed(() => visiblePages.value.at(-1)?.pageInfo.hasNextPage ?? false)
  const pending = computed(() => requestPending.value || navigating.value || resetting.value)
  const initialError = computed(() => active.value?.initialError ?? '')
  const appendError = computed(() => active.value?.appendError ?? '')

  async function loadMore() {
    if (pending.value || !hasMore.value || appendError.value) return
    navigating.value = true
    const nextPage = page.value + 1
    interactiveDepth.value = Math.max(interactiveDepth.value, nextPage)
    try {
      await router.push({ query: { ...route.query, page: String(nextPage) } })
    } finally {
      navigating.value = false
    }
  }

  function retry() {
    if (pending.value) return
    return refresh()
  }

  return {
    products, totalCount, page, pending, initialError, appendError, hasMore, loadMore, retry,
    pageCount: computed(() => Math.ceil(totalCount.value / PAGE_SIZE)),
    blogPosts: computed<BlogPostSummary[]>(() => []),
    eventId: computed<string | undefined>(() => undefined),
  }
}
