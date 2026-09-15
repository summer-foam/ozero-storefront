// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref, type Ref } from 'vue'
import { useSearchDiscovery } from '../../../composables/useSearchDiscovery'

const searchMocks = vi.hoisted(() => ({
  createSearchApi: vi.fn(),
  shopifyDiscovery: vi.fn(),
  getSearchDiscovery: vi.fn<() => Promise<unknown>>(),
}))

vi.mock('~~/services/api/shopify', () => ({ getShopifySearchDiscovery: searchMocks.shopifyDiscovery }))

mockNuxtImport('createSearchApi', () => searchMocks.createSearchApi)

let marketLocale: Ref<'en' | 'ja'>
mockNuxtImport('useStorefrontMarket', () => () => ({
  market: computed(() => ({ locale: marketLocale.value })),
  countryCode: computed(() => marketLocale.value === 'ja' ? 'JP' : 'US'),
  language: computed(() => marketLocale.value === 'ja' ? 'ja-JP' : 'en-US'),
  cacheKey: (scope: string) => marketLocale.value === 'ja'
    ? `${scope}:ja-JP:JPY`
    : `${scope}:en-US:USD`,
}))

const discovery = {
  words: ['winter gloves'],
  products: [{
    id: 101,
    keyName: 'alpine-insulated-glove',
    productName: 'Alpine Insulated Glove',
    coverImage: '/product.jpg',
    sellingPrice: 59,
    currencyName: 'USD',
  }],
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

describe('useSearchDiscovery', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    useRuntimeConfig().public.useMock = true
    await clearNuxtState()
    marketLocale = ref('en')
    searchMocks.getSearchDiscovery.mockResolvedValue(discovery)
    searchMocks.createSearchApi.mockReturnValue({
      getSearchDiscovery: searchMocks.getSearchDiscovery,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('captures request context together with its cache key before the asynchronous request starts', async () => {
    useRuntimeConfig().public.useMock = false
    searchMocks.shopifyDiscovery.mockImplementation(async (context) => ({ words: [context.country], products: [] }))
    const controller = useSearchDiscovery()
    const first = controller.load()
    marketLocale.value = 'ja'
    await first
    await nextTick()
    await controller.load()
    expect(searchMocks.shopifyDiscovery).toHaveBeenNthCalledWith(1, { country: 'US', language: 'en-US' })
    expect(searchMocks.shopifyDiscovery).toHaveBeenNthCalledWith(2, { country: 'JP', language: 'ja-JP' })
    expect(controller.data.value.words).toEqual(['JP'])
  })

  it('initializes the search API synchronously before delayed discovery loads', async () => {
    let setupActive = true
    searchMocks.createSearchApi.mockImplementation(() => {
      if (!setupActive) throw new Error('search API initialized after setup')
      return { getSearchDiscovery: searchMocks.getSearchDiscovery }
    })

    const searchDiscovery = useSearchDiscovery()
    setupActive = false
    await searchDiscovery.load()

    expect(searchMocks.createSearchApi).toHaveBeenCalledTimes(1)
    expect(searchDiscovery.data.value.words).toEqual(['winter gloves'])
  })

  it('caches search discovery separately for each storefront market', async () => {
    const searchDiscovery = useSearchDiscovery()

    await searchDiscovery.load()
    await searchDiscovery.load()

    expect(searchDiscovery.data.value).toMatchObject({
      words: ['winter gloves'],
      products: [{ slug: 'alpine-insulated-glove' }],
    })
    expect(searchMocks.getSearchDiscovery).toHaveBeenCalledTimes(1)
    expect(searchMocks.getSearchDiscovery).toHaveBeenLastCalledWith()

    marketLocale.value = 'ja'
    await searchDiscovery.load()

    expect(searchMocks.getSearchDiscovery).toHaveBeenCalledTimes(2)
    expect(searchMocks.getSearchDiscovery).toHaveBeenLastCalledWith()
  })

  it('refreshes expired discovery while keeping cached content visible', async () => {
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const searchDiscovery = useSearchDiscovery()

    await searchDiscovery.load()
    now += 10 * 60 * 1000 - 1
    await searchDiscovery.load()
    expect(searchMocks.getSearchDiscovery).toHaveBeenCalledTimes(1)

    const refreshed = {
      ...discovery,
      words: ['heated gloves'],
    }
    const request = deferred<typeof refreshed>()
    searchMocks.getSearchDiscovery.mockReturnValueOnce(request.promise)
    now += 2

    const refresh = searchDiscovery.load()
    await nextTick()

    expect(searchDiscovery.pending.value).toBe(false)
    expect(searchDiscovery.data.value.words).toEqual(['winter gloves'])

    request.resolve(refreshed)
    await refresh

    expect(searchMocks.getSearchDiscovery).toHaveBeenCalledTimes(2)
    expect(searchDiscovery.data.value.words).toEqual(['heated gloves'])
  })

  it('loads discovery automatically when the storefront market changes', async () => {
    const searchDiscovery = useSearchDiscovery()
    await searchDiscovery.load()

    marketLocale.value = 'ja'
    await nextTick()
    await expect.poll(() => searchMocks.getSearchDiscovery.mock.calls.length).toBe(2)

    expect(searchMocks.getSearchDiscovery).toHaveBeenLastCalledWith()
  })

  it('keeps cached discovery visible when a background refresh fails', async () => {
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const searchDiscovery = useSearchDiscovery()
    await searchDiscovery.load()

    const cause = new Error('refresh failed')
    searchMocks.getSearchDiscovery.mockRejectedValueOnce(cause)
    now += 10 * 60 * 1000 + 1

    await searchDiscovery.load()

    expect(searchDiscovery.data.value.words).toEqual(['winter gloves'])
    expect(searchDiscovery.error.value).toBe('')
    expect(consoleError).toHaveBeenCalledWith('[search discovery] request failed', cause)
  })

  it('keeps an empty discovery after a failure and refresh retries it', async () => {
    const cause = new Error('[nuxt] instance unavailable during request')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    searchMocks.getSearchDiscovery
      .mockRejectedValueOnce(cause)
      .mockResolvedValueOnce(discovery)
    const searchDiscovery = useSearchDiscovery()

    await searchDiscovery.load()

    expect(searchDiscovery.data.value).toEqual({ words: [], products: [] })
    expect(searchDiscovery.error.value).toBe('Unable to load recommendations.')
    expect(searchDiscovery.pending.value).toBe(false)
    expect(consoleError).toHaveBeenCalledWith('[search discovery] request failed', cause)

    await searchDiscovery.refresh()

    expect(searchDiscovery.data.value.words).toEqual(['winter gloves'])
    expect(searchDiscovery.error.value).toBe('')
    expect(searchMocks.getSearchDiscovery).toHaveBeenCalledTimes(2)
  })

  it('deduplicates concurrent same-market loads and shares pending state', async () => {
    const request = deferred<typeof discovery>()
    searchMocks.getSearchDiscovery.mockReturnValue(request.promise)
    const first = useSearchDiscovery()
    const second = useSearchDiscovery()

    const firstLoad = first.load()
    const secondLoad = second.load()
    await nextTick()
    const pendingDuringRequest = [first.pending.value, second.pending.value]

    request.resolve(discovery)
    await Promise.all([firstLoad, secondLoad])

    expect(searchMocks.getSearchDiscovery).toHaveBeenCalledTimes(1)
    expect(pendingDuringRequest).toEqual([true, true])
    expect(first.pending.value).toBe(false)
    expect(second.pending.value).toBe(false)
    expect(first.error.value).toBe('')
    expect(second.error.value).toBe('')
  })
})
