// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCart } from '../../../composables/useCart'
import { useCartStore } from '../../../stores/cart'

const { request, navigate, runtime, market, track } = vi.hoisted(() => ({
  request: vi.fn(), navigate: vi.fn(), track: vi.fn(),
  runtime: { public: { useMock: false, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
  market: { countryCode: { value: 'US' }, language: { value: 'EN' }, checkoutEnabled: { value: true } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => market)
mockNuxtImport('navigateTo', () => navigate)
mockNuxtImport('useAnalytics', () => () => ({ track }))
mockNuxtImport('useI18n', () => () => ({ t: (key: string) => key }))
vi.stubGlobal('$fetch', (url: string, options: unknown) => url === '/api/shopify/auth/session'
  ? Promise.resolve({ user: null, sessionKey: null })
  : ['/api/shopify/cart', '/api/shopify/checkout'].includes(url) ? request(url, options) : Promise.resolve({}))

const remote = { buyerCountryCode: 'US', id: 'gid://shopify/Cart/1', checkoutUrl: 'https://store.myshopify.com/cart/c/fresh', items: [{ id: 'gid://shopify/CartLine/1', productId: 'gid://shopify/Product/1', skuId: 'gid://shopify/ProductVariant/1', title: 'Gloves', quantity: 1, price: 10, image: '', variant: '', currency: 'USD' }], currency: 'USD', subtotal: 10 }

beforeEach(() => {
  localStorage.clear(); setActivePinia(createPinia()); request.mockReset(); navigate.mockReset(); track.mockReset()
  runtime.public.useMock = false; market.countryCode.value = 'US'
})
describe('cart to hosted checkout', () => {
  it('rejects a pending checkout after a same-ID cart invalidation from another tab', async () => {
    const { flow } = setup()
    let finish!: (value: unknown) => void
    request.mockResolvedValueOnce({ cart: remote }).mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    const pending = flow.proceedToCheckout()
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
    window.dispatchEvent(new StorageEvent('storage', { key: 'ozero_cart_v1' }))
    finish({ cart: remote, checkoutUrl: remote.checkoutUrl })
    expect(await pending).toBe(false)
    expect(navigate).not.toHaveBeenCalled()
  })
  it('does not start checkout while an item is being moved to the wishlist', async () => {
    const { store, flow } = setup()
    store.itemActionPending = true
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(request).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
    expect(track).not.toHaveBeenCalled()
  })
  function setup() {
    const store = useCartStore()
    store.replaceFromShopify({ ...remote, checkoutUrl: 'https://evil.test/cached' })
    return { store, flow: useCart() }
  }
  it('uses a fresh server-validated URL and keeps the cart after navigation', async () => {
    const { store, flow } = setup()
    request.mockResolvedValueOnce({ cart: remote }).mockResolvedValueOnce({ cart: remote, checkoutUrl: remote.checkoutUrl })
    expect(await flow.proceedToCheckout()).toBe(true)
    expect(request).toHaveBeenLastCalledWith('/api/shopify/checkout', { method: 'POST', body: { cartId: remote.id, country: 'US', language: 'EN' }, retry: 0, headers: { 'X-Ozero-Session': 'guest' } })
    expect(navigate).toHaveBeenCalledWith(remote.checkoutUrl, { external: true })
    expect(store.items).toHaveLength(1)
    expect(track).toHaveBeenCalledExactlyOnceWith('checkout_redirect', { currency: 'USD', items: [{ productId: remote.items[0]!.productId, variantId: remote.items[0]!.skuId, name: 'Gloves', price: 10, quantity: 1 }] })
    expect(track.mock.invocationCallOrder[0]).toBeLessThan(navigate.mock.invocationCallOrder[0]!)
  })
  it('does not use a cached URL or navigate after a failed fresh query', async () => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: remote }).mockRejectedValueOnce(new Error('network secret'))
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(navigate).not.toHaveBeenCalled()
    expect(flow.checkoutError.value).toBe('commerce.hostedCheckout.unavailable')
    expect(flow.checkoutLoading.value).toBe(false)
    expect(track).not.toHaveBeenCalled()
  })
  it('hands the freshly validated checkout to a presenter and locks cart writes until it closes', async () => {
    const { store, flow } = setup()
    request.mockResolvedValueOnce({ cart: remote }).mockResolvedValueOnce({ cart: remote, checkoutUrl: remote.checkoutUrl })
    let close!: () => void
    const presented: string[] = []
    const pending = flow.proceedToCheckout((url: string, id: string) => {
      presented.push(url, id)
      return new Promise<void>(resolve => { close = resolve })
    })
    await vi.waitFor(() => expect(presented).toEqual([remote.checkoutUrl, remote.id]))
    expect(store.checkoutPending).toBe(true)
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(navigate).not.toHaveBeenCalled()
    close()
    expect(await pending).toBe(true)
    expect(store.checkoutPending).toBe(false)
    expect(store.items).toHaveLength(1)
  })
  it('never invokes a presenter when fresh checkout preparation fails', async () => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: remote }).mockRejectedValueOnce(new Error('network'))
    const present = vi.fn()
    expect(await flow.proceedToCheckout(present)).toBe(false)
    expect(present).not.toHaveBeenCalled()
  })
  it('suppresses a second checkout while the first is pending', async () => {
    const { flow } = setup()
    let finish!: (value: unknown) => void
    request.mockResolvedValueOnce({ cart: remote }).mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    const first = flow.proceedToCheckout()
    expect(await flow.proceedToCheckout()).toBe(false)
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
    finish({ cart: remote, checkoutUrl: remote.checkoutUrl })
    expect(await first).toBe(true)
    expect(navigate).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledTimes(1)
  })
  it('refuses preview checkout and never re-enters a local checkout page', async () => {
    runtime.public.useMock = true
    const { flow } = setup()
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(request).not.toHaveBeenCalled(); expect(navigate).not.toHaveBeenCalled()
    expect(flow.checkoutError.value).toBe('commerce.hostedCheckout.previewUnavailable')
    expect(track).not.toHaveBeenCalled()
  })
  it('does not navigate if the market changes during preparation', async () => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: remote }).mockImplementationOnce(() => {
      market.countryCode.value = 'JP'
      return Promise.resolve({ cart: remote, checkoutUrl: remote.checkoutUrl })
    })
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(navigate).not.toHaveBeenCalled()
    expect(track).not.toHaveBeenCalled()
  })
  it('still navigates after an analytics sink throws', async () => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: remote }).mockResolvedValueOnce({ cart: remote, checkoutUrl: remote.checkoutUrl })
    track.mockImplementation(() => { throw new Error('analytics failed') })
    expect(await flow.proceedToCheckout()).toBe(true)
    expect(navigate).toHaveBeenCalledExactlyOnceWith(remote.checkoutUrl, { external: true })
  })
  it('does not emit checkout_redirect after a failed cart write', async () => {
    const { store, flow } = setup()
    request.mockRejectedValueOnce(new Error('write failed')).mockResolvedValueOnce({ cart: remote })
    store.updateQuantity(remote.items[0]!.skuId, 2)
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(track).not.toHaveBeenCalled(); expect(navigate).not.toHaveBeenCalled()
  })
  it.each(['http://store.myshopify.com/cart/c/fresh', 'https://user:pass@store.myshopify.com/cart/c/fresh'])('does not track an unsafe checkout URL %s', async (checkoutUrl) => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: remote }).mockResolvedValueOnce({ cart: remote, checkoutUrl })
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(track).not.toHaveBeenCalled(); expect(navigate).not.toHaveBeenCalled()
  })
})
