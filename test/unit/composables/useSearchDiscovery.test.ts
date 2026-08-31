// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref, type Ref } from 'vue'
import { useSearchDiscovery } from '../../../composables/useSearchDiscovery'

const searchMocks = vi.hoisted(() => ({
  createSearchApi: vi.fn(),
  getSearchDiscovery: vi.fn<(currency: string) => Promise<unknown>>(),
}))

mockNuxtImport('createSearchApi', () => searchMocks.createSearchApi)

let currency: Ref<string>
mockNuxtImport('useCurrency', () => () => ({ currency }))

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
    await clearNuxtState()
    currency = ref('USD')
    searchMocks.getSearchDiscovery.mockResolvedValue(discovery)
    searchMocks.createSearchApi.mockReturnValue({
      getSearchDiscovery: searchMocks.getSearchDiscovery,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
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

  it('caches search discovery separately for each currency', async () => {
    const searchDiscovery = useSearchDiscovery()

    await searchDiscovery.load()
    await searchDiscovery.load()

    expect(searchDiscovery.data.value).toMatchObject({
      words: ['winter gloves'],
      products: [{ slug: 'alpine-insulated-glove' }],
    })
    expect(searchMocks.getSearchDiscovery).toHaveBeenCalledTimes(1)
    expect(searchMocks.getSearchDiscovery).toHaveBeenLastCalledWith('USD')

    currency.value = 'CAD'
    await searchDiscovery.load()

    expect(searchMocks.getSearchDiscovery).toHaveBeenCalledTimes(2)
    expect(searchMocks.getSearchDiscovery).toHaveBeenLastCalledWith('CAD')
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

  it('deduplicates concurrent same-currency loads and shares pending state', async () => {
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
