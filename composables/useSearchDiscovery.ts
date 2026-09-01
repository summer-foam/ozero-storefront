import { mapSearchDiscovery } from '~~/services/adapters/search.adapter'
import type { SearchDiscovery } from '~~/types/search'
import { normalizeCurrencyCode } from '~~/utils/price'

const DISCOVERY_ERROR = 'Unable to load recommendations.'
const DISCOVERY_CACHE_TTL_MS = 10 * 60 * 1000
const SEARCH_DISCOVERY_IN_FLIGHT = Symbol('search-discovery-in-flight')

type SearchDiscoveryNuxtApp = ReturnType<typeof useNuxtApp> & {
  [SEARCH_DISCOVERY_IN_FLIGHT]?: Map<string, Promise<SearchDiscovery>>
}

export function useSearchDiscovery() {
  const nuxtApp = useNuxtApp() as SearchDiscoveryNuxtApp
  const inFlight = nuxtApp[SEARCH_DISCOVERY_IN_FLIGHT] ??= new Map()
  const { currency } = useCurrency()
  const { getSearchDiscovery } = createSearchApi()
  const cache = useState<Record<string, SearchDiscovery>>('search-discovery-cache', () => ({}))
  const cacheUpdatedAt = useState<Record<string, number>>('search-discovery-cache-updated-at', () => ({}))
  const pendingKeys = useState<Record<string, boolean>>('search-discovery-pending', () => ({}))
  const errors = useState<Record<string, string>>('search-discovery-errors', () => ({}))
  const currencyKey = computed(() => normalizeCurrencyCode(currency.value))

  const data = computed(() => cache.value[currencyKey.value] ?? { words: [], products: [] })
  const pending = computed(() => pendingKeys.value[currencyKey.value] ?? false)
  const error = computed(() => errors.value[currencyKey.value] ?? '')

  function load(force = false) {
    const key = currencyKey.value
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
        const loaded = mapSearchDiscovery(await getSearchDiscovery(key))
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

  watch(currencyKey, () => {
    void load()
  })

  return { data, pending, error, load, refresh }
}
