import { mapSearchDiscovery } from '~~/services/adapters/search.adapter'
import { getShopifySearchDiscovery } from '~~/services/api/shopify'
import type { SearchDiscovery } from '~~/types/search'

const DISCOVERY_ERROR = 'Unable to load recommendations.'
const DISCOVERY_CACHE_TTL_MS = 10 * 60 * 1000
const SEARCH_DISCOVERY_IN_FLIGHT = Symbol('search-discovery-in-flight')

type SearchDiscoveryNuxtApp = ReturnType<typeof useNuxtApp> & {
  [SEARCH_DISCOVERY_IN_FLIGHT]?: Map<string, Promise<SearchDiscovery>>
}

export function useSearchDiscovery() {
  const nuxtApp = useNuxtApp() as SearchDiscoveryNuxtApp
  const inFlight = nuxtApp[SEARCH_DISCOVERY_IN_FLIGHT] ??= new Map()
  const storefront = useStorefrontMarket()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const { getSearchDiscovery } = createSearchApi()
  const cache = useState<Record<string, SearchDiscovery>>('search-discovery-cache', () => ({}))
  const cacheUpdatedAt = useState<Record<string, number>>('search-discovery-cache-updated-at', () => ({}))
  const pendingKeys = useState<Record<string, boolean>>('search-discovery-pending', () => ({}))
  const errors = useState<Record<string, string>>('search-discovery-errors', () => ({}))
  const marketKey = computed(() => storefront.cacheKey('search-discovery'))

  const data = computed(() => cache.value[marketKey.value] ?? { words: [], products: [] })
  const pending = computed(() => pendingKeys.value[marketKey.value] ?? false)
  const error = computed(() => errors.value[marketKey.value] ?? '')

  function load(force = false) {
    const key = marketKey.value
    const context = useMock ? undefined : { country: storefront.countryCode.value, language: storefront.language.value }
    const cached = cache.value[key]
    const updatedAt = cacheUpdatedAt.value[key] ?? 0
    const isFresh = Boolean(cached) && Date.now() - updatedAt < DISCOVERY_CACHE_TTL_MS
    if (!force && isFresh) return Promise.resolve(cached!)

    const activeRequest = inFlight.get(key)
    if (activeRequest) return activeRequest

    errors.value = { ...errors.value, [key]: '' }
    pendingKeys.value = { ...pendingKeys.value, [key]: !cached }

    const request = Promise.resolve().then(async () => {
      try {
        const loaded = useMock
          ? mapSearchDiscovery(await getSearchDiscovery())
          : await getShopifySearchDiscovery(context)
        cache.value = { ...cache.value, [key]: loaded }
        cacheUpdatedAt.value = { ...cacheUpdatedAt.value, [key]: Date.now() }
        return loaded
      } catch (cause) {
        console.error('[search discovery] request failed', cause)
        errors.value = {
          ...errors.value,
          [key]: cache.value[key] ? '' : DISCOVERY_ERROR,
        }
        return cache.value[key] ?? { words: [], products: [] }
      } finally {
        if (inFlight.get(key) === request) inFlight.delete(key)
        pendingKeys.value = { ...pendingKeys.value, [key]: false }
      }
    })
    inFlight.set(key, request)
    return request
  }

  function refresh() {
    return load(true)
  }

  watch(marketKey, () => {
    void load()
  })

  return { data, pending, error, load, refresh }
}
