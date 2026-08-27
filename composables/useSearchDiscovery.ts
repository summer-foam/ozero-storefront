import { mapSearchDiscovery } from '~~/services/adapters/search.adapter'
import type { SearchDiscovery } from '~~/types/search'
import { normalizeCurrencyCode } from '~~/utils/price'

const FALLBACK_ERROR = 'Unable to load search discovery.'
const SEARCH_DISCOVERY_IN_FLIGHT = Symbol('search-discovery-in-flight')

type SearchDiscoveryNuxtApp = ReturnType<typeof useNuxtApp> & {
  [SEARCH_DISCOVERY_IN_FLIGHT]?: Map<string, Promise<SearchDiscovery>>
}

function readableError(error: unknown) {
  return error instanceof Error && error.message ? error.message : FALLBACK_ERROR
}

export function useSearchDiscovery() {
  const nuxtApp = useNuxtApp() as SearchDiscoveryNuxtApp
  const inFlight = nuxtApp[SEARCH_DISCOVERY_IN_FLIGHT] ??= new Map()
  const { currency } = useCurrency()
  const cache = useState<Record<string, SearchDiscovery>>('search-discovery-cache', () => ({}))
  const pendingKeys = useState<Record<string, boolean>>('search-discovery-pending', () => ({}))
  const errors = useState<Record<string, string>>('search-discovery-errors', () => ({}))
  const currencyKey = computed(() => normalizeCurrencyCode(currency.value))

  const data = computed(() => cache.value[currencyKey.value] ?? { words: [], products: [] })
  const pending = computed(() => pendingKeys.value[currencyKey.value] ?? false)
  const error = computed(() => errors.value[currencyKey.value] ?? '')

  function load(force = false) {
    const key = currencyKey.value
    if (!force && cache.value[key]) return Promise.resolve(cache.value[key])

    const activeRequest = inFlight.get(key)
    if (activeRequest) return activeRequest

    errors.value = { ...errors.value, [key]: '' }
    pendingKeys.value = { ...pendingKeys.value, [key]: true }

    let request!: Promise<SearchDiscovery>
    request = Promise.resolve().then(async () => {
      try {
        const loaded = mapSearchDiscovery(await getSearchDiscovery(key))
        cache.value = { ...cache.value, [key]: loaded }
        return loaded
      } catch (cause) {
        errors.value = { ...errors.value, [key]: readableError(cause) }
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

  return { data, pending, error, load, refresh }
}
