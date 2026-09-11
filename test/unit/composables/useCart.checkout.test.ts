// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCart } from '../../../composables/useCart'
import { useCartStore } from '../../../stores/cart'

const { request, navigate, runtime, market } = vi.hoisted(() => ({
  request: vi.fn(), navigate: vi.fn(),
  runtime: { public: { useMock: false }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
  market: { countryCode: { value: 'US' } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => market)
mockNuxtImport('navigateTo', () => navigate)
mockNuxtImport('useI18n', () => () => ({ t: (key: string) => key }))
vi.stubGlobal('$fetch', (url: string, options: unknown) => url === '/api/shopify/auth/session'
  ? Promise.resolve({ user: null, sessionKey: null })
  : ['/api/shopify/cart', '/api/shopify/checkout'].includes(url) ? request(url, options) : Promise.resolve({}))

const remote = { id: 'gid://shopify/Cart/1', checkoutUrl: 'https://store.myshopify.com/cart/c/fresh', items: [{ id: 'gid://shopify/CartLine/1', productId: 'gid://shopify/Product/1', skuId: 'gid://shopify/ProductVariant/1', title: 'Gloves', quantity: 1, price: 10, image: '', variant: '', currency: 'USD' }], currency: 'USD', subtotal: 10 }

beforeEach(() => {
  localStorage.clear(); setActivePinia(createPinia()); request.mockReset(); navigate.mockReset()
  runtime.public.useMock = false; market.countryCode.value = 'US'
})
describe('cart to hosted checkout', () => {
  it('does not start checkout while an item is being moved to the wishlist', async () => {
    const { store, flow } = setup()
    store.itemActionPending = true
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(request).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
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
    expect(request).toHaveBeenLastCalledWith('/api/shopify/checkout', { method: 'POST', body: { cartId: remote.id }, retry: 0, headers: { 'X-Ozero-Session': 'guest' } })
    expect(navigate).toHaveBeenCalledWith(remote.checkoutUrl, { external: true })
    expect(store.items).toHaveLength(1)
  })
  it('does not use a cached URL or navigate after a failed fresh query', async () => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: remote }).mockRejectedValueOnce(new Error('network secret'))
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(navigate).not.toHaveBeenCalled()
    expect(flow.checkoutError.value).toBe('commerce.hostedCheckout.unavailable')
    expect(flow.checkoutLoading.value).toBe(false)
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
  })
  it('refuses preview checkout and never re-enters a local checkout page', async () => {
    runtime.public.useMock = true
    const { flow } = setup()
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(request).not.toHaveBeenCalled(); expect(navigate).not.toHaveBeenCalled()
    expect(flow.checkoutError.value).toBe('commerce.hostedCheckout.previewUnavailable')
  })
  it('does not navigate if the market changes during preparation', async () => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: remote }).mockImplementationOnce(() => {
      market.countryCode.value = 'JP'
      return Promise.resolve({ cart: remote, checkoutUrl: remote.checkoutUrl })
    })
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(navigate).not.toHaveBeenCalled()
  })
})
