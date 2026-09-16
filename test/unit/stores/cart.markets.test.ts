// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useCartStore } from '~~/stores/cart'
import type { Cart } from '~~/types/cart'

const { request, runtime, market } = vi.hoisted(() => ({
  request: vi.fn(),
  runtime: { public: { useMock: false, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
  market: { countryCode: { value: 'US' } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => market)
vi.stubGlobal('$fetch', (url: string, options: unknown) => url === '/api/shopify/cart' ? request(url, options) : Promise.resolve({}))
const line = { id: 'gid://shopify/CartLine/1', productId: 'gid://shopify/Product/1', skuId: 'gid://shopify/ProductVariant/1', title: 'Glove', quantity: 1, price: 20, image: '', variant: '', currency: 'USD' }
const cart = (country = 'US'): Cart => ({ id: 'gid://shopify/Cart/1', checkoutUrl: 'https://shop.test/checkout', buyerCountryCode: country, currency: 'USD', items: [{ ...line }], total: 20 })
let store: ReturnType<typeof useCartStore>
beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  request.mockReset()
  market.countryCode = ref('US')
  store = useCartStore()
})
afterEach(() => {
  store.$dispose()
  vi.restoreAllMocks()
})

describe('cart market synchronization', () => {
  it('waits for deferred persisted-cart hydration before allowing a new write', async () => {
    store.$dispose()
    localStorage.setItem('ozero_cart_v1', JSON.stringify({ cartId: cart().id, items: [line] }))
    setActivePinia(createPinia())
    let resolve!: (result: { cart: Cart }) => void
    request.mockReturnValueOnce(new Promise(done => { resolve = done }))
    store = useCartStore()
    await nextTick()
    expect(store.marketBusy).toBe(true)
    expect(await store.addItem(line)).toEqual({ success: false })
    resolve({ cart: cart() })
    await store.waitForCartWrites()
    expect(store.marketReady).toBe(true)
    expect(store.items).toEqual([line])
  })
  it('discards a delayed Korean result when rapid switches end back in the US', async () => {
    store.replaceFromShopify(cart())
    let resolve!: (result: { cart: Cart }) => void
    request.mockReturnValueOnce(new Promise(done => { resolve = done })).mockResolvedValue({ cart: cart() })
    market.countryCode.value = 'KR'
    await nextTick()
    market.countryCode.value = 'JP'
    market.countryCode.value = 'US'
    const completed = store.ensureCurrentMarket('US')
    resolve({ cart: cart('KR') })
    expect(await completed).toBe(true)
    expect(store.buyerCountryCode).toBe('US')
    expect(store.marketBusy).toBe(false)
    expect(request.mock.calls.map(call => call[1].body.country)).toEqual(['KR', 'US'])
  })
  it('requires an actual buyer country even when all prices are USD', () => {
    store.replaceFromShopify(cart('JP'))
    expect(store.marketReady).toBe(false)
    store.replaceFromShopify(cart('US'))
    expect(store.marketReady).toBe(true)
  })
  it('blocks writes until a country change is confirmed and preserves warnings', async () => {
    store.replaceFromShopify(cart())
    let resolve!: (result: { cart: Cart }) => void
    request.mockReturnValue(new Promise(done => { resolve = done }))
    market.countryCode.value = 'KR'
    await nextTick()
    expect(store.marketBusy).toBe(true)
    expect(await store.addShopifyItem(line)).toEqual({ success: false })
    expect(request.mock.calls[0]?.[1].body).toMatchObject({ operation: 'buyerIdentity', country: 'KR', language: 'KO', buyerIdentity: { countryCode: 'KR' } })
    resolve({ cart: { ...cart('KR'), warnings: [{ code: 'MERCHANDISE_OUT_OF_STOCK', message: '재고가 없습니다.' }] } })
    await store.waitForCartWrites()
    expect(store.marketReady).toBe(true)
    expect(store.warnings).toHaveLength(1)
  })
  it('does not call a USD cart synchronized when Shopify confirms another country', async () => {
    store.replaceFromShopify(cart())
    request.mockResolvedValue({ cart: cart('JP') })
    expect(await store.ensureCurrentMarket()).toBe(false)
    expect(store.syncError).toBe(true)
  })
  it('marks another tab change as unverified, without inventing a request failure', async () => {
    store.replaceFromShopify(cart())
    await nextTick()
    localStorage.setItem('ozero_cart_v1', JSON.stringify({ cartId: cart().id, items: [line] }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'ozero_cart_v1' }))
    expect(store.marketReady).toBe(false)
    expect(store.syncError).toBe(false)
    expect(store.checkoutUrl).toBe('')
    request.mockResolvedValue({ cart: cart() })
    expect(await store.ensureCurrentMarket()).toBe(true)
  })
  it('silently checks a stale cart on window return and deduplicates focus events', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    store.replaceFromShopify(cart())
    let finish!: (value: { cart: Cart }) => void
    request.mockReturnValue(new Promise(resolve => { finish = resolve }))
    now.mockReturnValue(1_300_000)
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('focus'))
    expect(store.syncError).toBe(false)
    expect(store.marketBusy).toBe(false)
    expect(store.updating).toBe(false)
    expect(store.checkoutUrl).toBe('https://shop.test/checkout')
    await nextTick()
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith('/api/shopify/cart', {
      method: 'POST',
      body: { operation: 'get', cartId: cart().id, country: 'US', language: 'EN' },
    })
    finish({ cart: { ...cart(), items: [{ ...line, quantity: 2 }] } })
    await vi.waitFor(() => expect(store.items[0]?.quantity).toBe(2))
    expect(store.marketReady).toBe(true)
    expect(store.syncError).toBe(false)
  })

  it('skips the focus refresh while the last successful synchronization is under five minutes old', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    store.replaceFromShopify(cart())
    now.mockReturnValue(1_299_999)
    window.dispatchEvent(new Event('focus'))
    await nextTick()
    expect(request).not.toHaveBeenCalled()
    expect(store.marketReady).toBe(true)
    expect(store.checkoutUrl).toBe('https://shop.test/checkout')
  })

  it('keeps a stale cart usable when its silent focus refresh fails', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    store.replaceFromShopify(cart())
    request.mockRejectedValue(new Error('offline'))
    now.mockReturnValue(1_300_000)
    window.dispatchEvent(new Event('focus'))
    expect(store.syncError).toBe(false)
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    await nextTick()
    expect(store.syncError).toBe(false)
    expect(store.marketBusy).toBe(false)
    expect(store.updating).toBe(false)
    expect(store.items).toEqual([line])
    expect(store.checkoutUrl).toBe('https://shop.test/checkout')
  })
  it('does not invalidate a checkout session merely because its parent window gains focus', async () => {
    store.replaceFromShopify(cart())
    store.checkoutPending = true
    const revision = store.invalidationRevision
    window.dispatchEvent(new Event('focus'))
    expect(store.invalidationRevision).toBe(revision)
    expect(store.marketReady).toBe(true)
    expect(store.syncError).toBe(false)
    expect(request).not.toHaveBeenCalled()
  })
  it('starts a new same-country synchronization after cross-tab invalidation supersedes an in-flight result', async () => {
    store.replaceFromShopify(cart())
    await nextTick()
    let finish!: (value: { cart: Cart }) => void
    request.mockReturnValueOnce(new Promise(resolve => { finish = resolve })).mockResolvedValue({ cart: cart() })
    const old = store.ensureCurrentMarket()
    await nextTick()
    window.dispatchEvent(new StorageEvent('storage', { key: 'ozero_cart_v1' }))
    const latest = store.ensureCurrentMarket()
    finish({ cart: cart('JP') })
    expect(await old).toBe(false)
    expect(await latest).toBe(true)
    expect(store.buyerCountryCode).toBe('US')
    expect(store.marketBusy).toBe(false)
  })
  it('recovers an expired persisted cart only after a read confirms it is missing', async () => {
    store.replaceFromShopify(cart())
    request.mockRejectedValueOnce(new Error('Cart expired')).mockResolvedValueOnce({ cart: null })
    expect(await store.ensureCurrentMarket()).toBe(true)
    expect(store.cartId).toBeNull()
    expect(store.items).toEqual([])
  })
  it('rejects non-USD line costs without relabeling them', () => {
    store.replaceFromShopify({ ...cart(), items: [{ ...line, currency: 'JPY' }] })
    expect(store.marketReady).toBe(false)
    expect(store.items[0]?.currency).toBe('JPY')
  })
  it('publishes a new revision even when a country update leaves item content identical', async () => {
    store.replaceFromShopify(cart())
    await nextTick()
    const first = JSON.parse(localStorage.getItem('ozero_cart_v1')!).revision
    store.replaceFromShopify(cart('KR'))
    await nextTick()
    expect(JSON.parse(localStorage.getItem('ozero_cart_v1')!).revision).not.toBe(first)
  })
})
