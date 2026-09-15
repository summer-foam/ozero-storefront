// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCartStore } from '../../../stores/cart'
import type { Cart, CartItem } from '../../../types/cart'

const { request, track, runtime, market } = vi.hoisted(() => ({
  request: vi.fn(), track: vi.fn(),
  runtime: { public: { useMock: false, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
  market: { countryCode: { value: 'US' }, language: { value: 'EN' } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => market)
mockNuxtImport('useAnalytics', () => () => ({ track }))
vi.stubGlobal('$fetch', (url: string, options: unknown) => url === '/api/shopify/cart' ? request(url, options) : Promise.resolve({}))
const line: CartItem = { id: 'gid://shopify/CartLine/1', productId: 'gid://shopify/Product/1', skuId: 'gid://shopify/ProductVariant/1', title: 'Gloves', quantity: 1, price: 20, image: '', variant: '', currency: 'USD' }
const cart = (items: CartItem[] = [{ ...line }]): Cart => ({ id: 'gid://shopify/Cart/1', items, currency: 'USD', buyerCountryCode: 'US' })
function deferred() {
  let resolve!: (value: { cart: Cart }) => void
  return { promise: new Promise<{ cart: Cart }>(done => { resolve = done }), resolve: (value: Cart) => resolve({ cart: value }) }
}
beforeEach(() => {
  localStorage.clear(); setActivePinia(createPinia()); request.mockReset(); track.mockReset()
  market.countryCode.value = 'US'; runtime.public.useMock = false
})
describe('cart mutation analytics', () => {
  it('emits once inside a shared pending add operation after confirmation', async () => {
    const store = useCartStore(); const pending = deferred()
    request.mockReturnValueOnce(pending.promise)
    const first = store.addShopifyItem({ ...line }); const second = store.addShopifyItem({ ...line })
    expect(track).not.toHaveBeenCalled()
    pending.resolve(cart())
    expect(await first).toEqual({ success: true }); expect(await second).toEqual({ success: true })
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith('add_to_cart', expect.objectContaining({ items: [expect.objectContaining({ quantity: 1 })] }))
  })
  it('takes each quantity baseline when queued work starts, never from optimistic quantities', async () => {
    const store = useCartStore(); store.replaceFromShopify(cart())
    const pending = deferred(); request.mockReturnValueOnce(pending.promise).mockResolvedValueOnce({ cart: cart([{ ...line, quantity: 5 }]) })
    store.updateQuantity(line.skuId, 3); store.updateQuantity(line.skuId, 5)
    expect(track).not.toHaveBeenCalled()
    pending.resolve(cart([{ ...line, quantity: 3 }]))
    await store.waitForCartWrites()
    expect(track.mock.calls.map(([name, payload]) => [name, payload.items[0].quantity])).toEqual([['add_to_cart', 2], ['add_to_cart', 2]])
  })
  it('tracks legacy removal and successful confirmed replacement', async () => {
    const store = useCartStore(); store.replaceFromShopify(cart([{ ...line, quantity: 3 }]))
    const replacement = { ...line, skuId: 'gid://shopify/ProductVariant/2', quantity: 3 }
    request.mockResolvedValueOnce({ cart: cart([replacement]) }).mockResolvedValueOnce({ cart: cart([]) })
    expect(await store.updateVariant(line.id, replacement)).toBe(true)
    store.removeItem(replacement.skuId); await store.waitForCartWrites()
    expect(track.mock.calls.map(([name, payload]) => [name, payload.items[0].variantId, payload.items[0].quantity])).toEqual([['remove_from_cart', line.skuId, 3], ['add_to_cart', replacement.skuId, 3], ['remove_from_cart', replacement.skuId, 3]])
  })
  it('does not emit on a failed add, failed write, or partial replacement confirmation', async () => {
    const store = useCartStore(); store.replaceFromShopify(cart([{ ...line, quantity: 3 }]))
    request.mockRejectedValueOnce(new Error('offline'))
    expect(await store.addShopifyItem(line)).toEqual({ success: false })
    store.syncError = false
    request.mockRejectedValueOnce(new Error('offline'))
    store.updateQuantity(line.skuId, 5); await store.waitForCartWrites()
    store.syncError = false
    request.mockResolvedValueOnce({ cart: cart([{ ...line, skuId: 'gid://shopify/ProductVariant/2' }]) })
    expect(await store.updateVariant(line.id, { ...line, skuId: 'gid://shopify/ProductVariant/2' })).toBe(false)
    expect(track).not.toHaveBeenCalled()
  })
  it.each(['clear', 'market', 'identity'] as const)('does not emit for an add invalidated by %s', async (reason) => {
    const store = useCartStore(); store.replaceFromShopify(cart())
    const pending = deferred(); request.mockReturnValueOnce(pending.promise)
    const operation = store.addShopifyItem(line)
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    if (reason === 'clear') store.clear()
    if (reason === 'market') market.countryCode.value = 'JP'
    if (reason === 'identity') store.replaceFromShopify({ ...cart(), id: 'gid://shopify/Cart/2' })
    pending.resolve(cart([{ ...line, quantity: 2 }]))
    await operation
    expect(track).not.toHaveBeenCalled()
  })
  it('updates baselines silently during hydration, refresh, market, and identity replacements', async () => {
    const store = useCartStore(); store.replaceFromShopify(cart())
    request.mockResolvedValueOnce({ cart: cart([{ ...line, quantity: 2 }]) }).mockResolvedValueOnce({ cart: cart([{ ...line, quantity: 3 }]) })
    await store.syncRemoteCart(store.cartId!); await store.ensureCurrentMarket('US')
    store.replaceFromShopify({ ...cart([{ ...line, quantity: 4 }]), id: 'gid://shopify/Cart/2' })
    expect(track).not.toHaveBeenCalled()
  })
  it('does not let an analytics exception turn a confirmed mutation into failure', async () => {
    const store = useCartStore(); request.mockResolvedValueOnce({ cart: cart() }); track.mockImplementation(() => { throw new Error('sink failure') })
    expect(await store.addShopifyItem(line)).toEqual({ success: true })
    expect(store.syncError).toBe(false); expect(store.isOpen).toBe(true)
  })
  it('blocks writes after failed restoration until the current cart is confirmed', async () => {
    localStorage.setItem('ozero_cart_v1', JSON.stringify({ cartId: cart().id, items: [line] }))
    request.mockRejectedValueOnce(new Error('refresh failed')).mockRejectedValueOnce(new Error('read failed'))
    const store = useCartStore(); await store.waitForCartWrites()
    expect(await store.addShopifyItem(line)).toEqual({ success: false })
    expect(track).not.toHaveBeenCalled()
    request.mockResolvedValueOnce({ cart: cart([{ ...line, quantity: 3 }]) })
    expect(await store.ensureCurrentMarket()).toBe(true)
    expect(track).not.toHaveBeenCalled()
    request.mockResolvedValueOnce({ cart: cart([{ ...line, quantity: 4 }]) })
    expect(await store.addShopifyItem(line)).toEqual({ success: true })
    expect(track).toHaveBeenCalledWith('add_to_cart', expect.objectContaining({ items: [expect.objectContaining({ quantity: 1 })] }))
  })
  it('does not attribute an unrelated cart returned by an add response', async () => {
    const store = useCartStore(); store.replaceFromShopify(cart())
    request.mockResolvedValueOnce({ cart: { ...cart([{ ...line, quantity: 5 }]), id: 'gid://shopify/Cart/other' } })
    await store.addShopifyItem(line)
    expect(track).not.toHaveBeenCalled()
  })
  it.each(['clear', 'market'] as const)('does not emit for a pending quantity write invalidated by %s', async (reason) => {
    const store = useCartStore(); store.replaceFromShopify(cart())
    const pending = deferred(); request.mockReturnValueOnce(pending.promise)
    store.updateQuantity(line.skuId, 3)
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    if (reason === 'clear') store.clear()
    else market.countryCode.value = 'JP'
    pending.resolve(cart([{ ...line, quantity: 3 }]))
    await store.waitForCartWrites()
    expect(track).not.toHaveBeenCalled()
  })
})
