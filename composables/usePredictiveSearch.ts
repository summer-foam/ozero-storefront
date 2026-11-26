import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { getShopifyPredictiveSearch } from '~~/services/api/shopify'
import { mapProductCard } from '~~/services/adapters/product.adapter'
import type { PredictiveSearchResult } from '~~/types/search'

const PREDICTIVE_DEBOUNCE_MS = 200
const PREDICTIVE_CACHE_TTL_MS = 60 * 1000
const PREDICTIVE_CACHE_MAX_ENTRIES = 50
const CJK_PATTERN = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/

export function shouldRunPredictiveSearch(rawQuery: string): boolean {
  const trimmed = rawQuery.trim()
  if (!trimmed) return false
  if (CJK_PATTERN.test(trimmed)) return trimmed.length >= 1
  return trimmed.length >= 2
}

export function emptyPredictiveResult(query = ''): PredictiveSearchResult {
  return {
    query: query.trim(),
    queries: [],
    products: [],
    collections: [],
    articles: [],
  }
}

interface CacheEntry {
  result: PredictiveSearchResult
  loadedAt: number
}

export interface UsePredictiveSearchOptions {
  active?: Ref<boolean>
  debounceMs?: number
  limit?: number
}

export function usePredictiveSearch(
  keyword: Ref<string>,
  options: UsePredictiveSearchOptions = {},
) {
  const runtime = useRuntimeConfig()
  const storefront = useStorefrontMarket()
  const useMock = computed(() => Boolean(runtime.public.useMock))
  const debounceMs = options.debounceMs ?? PREDICTIVE_DEBOUNCE_MS
  const limit = options.limit ?? 6

  const cache = new Map<string, CacheEntry>()
  const result = ref<PredictiveSearchResult>(emptyPredictiveResult())
  const pending = ref(false)
  const error = ref('')

  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined
  let requestSeq = 0
  let disposed = false

  const trimmedQuery = computed(() => keyword.value.trim())
  const isActive = computed(() => (options.active ? options.active.value : true) && shouldRunPredictiveSearch(trimmedQuery.value))

  function clearTimer() {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
  }

  function abortInFlight() {
    if (controller) {
      controller.abort()
      controller = undefined
    }
  }

  function reset() {
    clearTimer()
    abortInFlight()
    requestSeq += 1
    pending.value = false
    error.value = ''
    result.value = emptyPredictiveResult()
  }

  function cacheKeyFor(query: string): string {
    return `${storefront.countryCode.value}:${storefront.language.value}:${query.toLowerCase()}`
  }

  function readCache(key: string): PredictiveSearchResult | null {
    const entry = cache.get(key)
    if (!entry) return null
    if (Date.now() - entry.loadedAt > PREDICTIVE_CACHE_TTL_MS) {
      cache.delete(key)
      return null
    }
    return entry.result
  }

  function writeCache(key: string, value: PredictiveSearchResult) {
    if (cache.size >= PREDICTIVE_CACHE_MAX_ENTRIES && !cache.has(key)) {
      const oldestKey = cache.keys().next().value
      if (oldestKey !== undefined) cache.delete(oldestKey)
    }
    cache.set(key, { result: value, loadedAt: Date.now() })
  }

  async function fetchMock(query: string): Promise<PredictiveSearchResult> {
    const { searchProducts } = createSearchApi()
    const raw = await searchProducts({ keyWord: query, pageIndex: 1, pageSize: limit })
    const products = (raw.models?.productModels ?? [])
      .slice(0, limit)
      .map(item => mapProductCard(item))
    return {
      query,
      queries: products.length ? [{ text: query, segments: [{ text: query, highlight: true }] }] : [],
      products,
      collections: [],
      articles: [],
    }
  }

  async function execute(query: string, force = false) {
    const normalized = query.trim()
    if (!shouldRunPredictiveSearch(normalized)) {
      reset()
      return
    }

    const key = cacheKeyFor(normalized)
    if (!force) {
      const cached = readCache(key)
      if (cached) {
        abortInFlight()
        pending.value = false
        error.value = ''
        result.value = cached
        return
      }
    }

    abortInFlight()
    const seq = ++requestSeq
    const nextController = typeof AbortController === 'function' ? new AbortController() : undefined
    controller = nextController
    pending.value = true
    error.value = ''

    try {
      const loaded = useMock.value
        ? await fetchMock(normalized)
        : await getShopifyPredictiveSearch(
            normalized,
            { limit, signal: nextController?.signal },
            { country: storefront.countryCode.value, language: storefront.language.value },
          )
      if (disposed || seq !== requestSeq) return
      writeCache(key, loaded)
      result.value = loaded
      pending.value = false
    }
    catch (cause) {
      if (disposed || seq !== requestSeq) return
      if (cause instanceof Error && cause.name === 'AbortError') return
      if (nextController?.signal.aborted) return
      pending.value = false
      error.value = 'Unable to load search suggestions.'
    }
    finally {
      if (controller === nextController) controller = undefined
    }
  }

  function refresh() {
    clearTimer()
    return execute(trimmedQuery.value, true)
  }

  watch(
    [trimmedQuery, () => storefront.countryCode.value, () => storefront.language.value, () => options.active?.value ?? true],
    ([nextQuery, , , active]) => {
      clearTimer()
      if (!active || !shouldRunPredictiveSearch(nextQuery)) {
        reset()
        return
      }
      const cached = readCache(cacheKeyFor(nextQuery))
      if (cached) {
        abortInFlight()
        pending.value = false
        error.value = ''
        result.value = cached
        return
      }
      pending.value = true
      error.value = ''
      timer = setTimeout(() => {
        void execute(nextQuery)
      }, debounceMs)
    },
  )

  onScopeDispose(() => {
    disposed = true
    clearTimer()
    abortInFlight()
  })

  return {
    result,
    pending,
    error,
    isActive,
    refresh,
    reset,
  }
}
