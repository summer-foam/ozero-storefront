// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { effectScope, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { shouldRunPredictiveSearch, usePredictiveSearch } from '~~/composables/usePredictiveSearch'
import type { PredictiveSearchResult } from '~~/types/search'

const { fetchPredictive, runtime, market } = vi.hoisted(() => ({
  fetchPredictive: vi.fn(),
  runtime: {
    public: { useMock: false, 'seo-utils': {} },
    app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' },
  },
  market: {
    countryCode: { value: 'US' },
    language: { value: 'en' },
  },
}))

vi.mock('~~/services/api/shopify', async (importOriginal) => {
  const actual = await importOriginal<typeof import('~~/services/api/shopify')>()
  return {
    ...actual,
    getShopifyPredictiveSearch: (...args: unknown[]) => fetchPredictive(...args),
  }
})

mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => market)

describe('usePredictiveSearch', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    fetchPredictive.mockReset()
    market.countryCode = ref('US')
    market.language = ref('en')
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('requires 2 characters for Latin text and 1 character for CJK', () => {
    expect(shouldRunPredictiveSearch('')).toBe(false)
    expect(shouldRunPredictiveSearch('g')).toBe(false)
    expect(shouldRunPredictiveSearch('gl')).toBe(true)
    expect(shouldRunPredictiveSearch('手')).toBe(true)
    expect(shouldRunPredictiveSearch('장')).toBe(true)
  })

  it('debounces requests, caches results, and ignores stale responses', async () => {
    let resolveFirst!: (value: PredictiveSearchResult) => void
    let resolveSecond!: (value: PredictiveSearchResult) => void
    fetchPredictive
      .mockImplementationOnce(() => new Promise<PredictiveSearchResult>((r) => { resolveFirst = r }))
      .mockImplementationOnce(() => new Promise<PredictiveSearchResult>((r) => { resolveSecond = r }))

    const scope = effectScope()
    const keyword = ref('')
    const active = ref(true)
    const composable = scope.run(() => usePredictiveSearch(keyword, { active, debounceMs: 100 }))!

    keyword.value = 'gl'
    await nextTick()
    expect(fetchPredictive).not.toHaveBeenCalled()

    vi.advanceTimersByTime(100)
    await nextTick()
    expect(fetchPredictive).toHaveBeenCalledTimes(1)

    keyword.value = 'gloves'
    await nextTick()
    vi.advanceTimersByTime(100)
    await nextTick()
    expect(fetchPredictive).toHaveBeenCalledTimes(2)

    // Stale response arrives after a newer request was dispatched.
    resolveFirst({ query: 'gl', queries: [{ text: 'old', segments: [{ text: 'old', highlight: false }] }], products: [], collections: [], articles: [] })
    await Promise.resolve()
    await nextTick()
    expect(composable.result.value.queries).toEqual([])

    resolveSecond({ query: 'gloves', queries: [{ text: 'winter gloves', segments: [{ text: 'winter gloves', highlight: false }] }], products: [], collections: [], articles: [] })
    await Promise.resolve()
    await nextTick()
    expect(composable.result.value.queries[0]!.text).toBe('winter gloves')
    expect(composable.pending.value).toBe(false)

    // Repeat query hits cache without another network call.
    keyword.value = ''
    await nextTick()
    keyword.value = 'gloves'
    await nextTick()
    expect(fetchPredictive).toHaveBeenCalledTimes(2)
    expect(composable.result.value.queries[0]!.text).toBe('winter gloves')

    scope.stop()
  })
})
