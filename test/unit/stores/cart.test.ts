// @vitest-environment nuxt

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { useCartStore } from '../../../stores/cart'
import type { CartItem } from '../../../types/cart'
import type { ShopifyCartResponse } from '../../../services/api/shopify-cart'

const { request, runtime } = vi.hoisted(() => ({
  request: vi.fn(), runtime: { public: { useMock: true, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => ({ countryCode: { value: 'US' } }))
vi.stubGlobal('$fetch', request)

function deferred() {
  let resolve!: (value: ShopifyCartResponse) => void
  const promise = new Promise<ShopifyCartResponse>(done => { resolve = done })
  return { promise, resolve }
}

function remoteCart(items = [cartItem({ skuId: 'gid://shopify/ProductVariant/1' })]): ShopifyCartResponse {
  return { cart: { id: 'gid://shopify/Cart/1', checkoutUrl: 'https://shop.test/checkout', items, currency: 'USD', subtotal: 20, total: 22, taxTotal: 2 } }
}

function cartItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    id: 'line-1',
    productId: 'product-1',
    skuId: 'sku-1',
    title: 'Glove - Black / M',
    quantity: 1,
    price: 20,
    image: '/glove.jpg',
    variant: 'Black / M',
    currency: 'USD',
    maxQuantity: 5,
    ...overrides,
  }
}

describe('useCartStore', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    runtime.public.useMock = true
    request.mockReset()
  })

  it('merges items with the same skuId and clamps to maxQuantity', () => {
    const store = useCartStore()

    store.addItem(cartItem({ quantity: 3 }))
    store.addItem(cartItem({ quantity: 4 }))

    expect(store.items).toHaveLength(1)
    expect(store.items[0]?.quantity).toBe(5)
  })

  it('updates item quantity and removes the item when quantity is zero', () => {
    const store = useCartStore()

    store.addItem(cartItem({ quantity: 2 }))
    store.updateQuantity('sku-1', 4)
    expect(store.items[0]?.quantity).toBe(4)

    store.updateQuantity('sku-1', 0)
    expect(store.items).toEqual([])
  })

  it('clears all items without closing the drawer state', () => {
    const store = useCartStore()

    store.addItem(cartItem())
    store.clear()

    expect(store.items).toEqual([])
    expect(store.isOpen).toBe(true)
  })

  it('hydrates items from localStorage and persists item changes', async () => {
    localStorage.setItem('ozero_cart_v1', JSON.stringify({ items: [cartItem({ quantity: 2 })] }))
    const store = useCartStore()

    expect(store.items).toHaveLength(1)
    expect(store.items[0]?.quantity).toBe(2)

    store.updateQuantity('sku-1', 3)
    await nextTick()

    expect(JSON.parse(localStorage.getItem('ozero_cart_v1') ?? '{}')).toMatchObject({
      items: [{ skuId: 'sku-1', quantity: 3 }],
    })
  })

  it('coalesces identical pending additions and persists the successful remote cart', async () => {
    runtime.public.useMock = false
    const response = deferred()
    request.mockReturnValue(response.promise)
    const store = useCartStore()
    const item = cartItem({ skuId: 'gid://shopify/ProductVariant/1' })
    const first = store.addItem(item)
    const second = store.addItem({ ...item })
    await nextTick()
    expect(request).toHaveBeenCalledTimes(1)
    expect(store.isOpen).toBe(false)
    response.resolve(remoteCart())
    expect(await first).toEqual({ success: true })
    expect(await second).toEqual({ success: true })
    await nextTick()
    expect(store).toMatchObject({ cartId: 'gid://shopify/Cart/1', checkoutUrl: 'https://shop.test/checkout', total: 22, taxTotal: 2, isOpen: true })
    expect(JSON.parse(localStorage.getItem('ozero_cart_v1')!)).toMatchObject({ cartId: 'gid://shopify/Cart/1', items: [{ skuId: item.skuId }] })
  })

  it('serializes different variants and uses the created cart ID for the next add', async () => {
    runtime.public.useMock = false
    const response = deferred()
    const firstItem = cartItem({ skuId: 'gid://shopify/ProductVariant/1' })
    const secondItem = cartItem({ skuId: 'gid://shopify/ProductVariant/2' })
    request.mockReturnValueOnce(response.promise).mockResolvedValueOnce(remoteCart([firstItem, secondItem]))
    const store = useCartStore()
    const first = store.addItem(firstItem)
    const second = store.addItem(secondItem)
    await nextTick()
    expect(request).toHaveBeenCalledTimes(1)
    response.resolve(remoteCart([firstItem]))
    await Promise.all([first, second])
    expect(request).toHaveBeenLastCalledWith('/api/shopify/cart', { method: 'POST', body: { operation: 'add', cartId: 'gid://shopify/Cart/1', variantId: secondItem.skuId, quantity: 1 } })
    expect(store.items).toHaveLength(2)
  })

  it.each(['network', 'empty'])('reports %s failure without changing the cart and permits manual retry', async (failure) => {
    runtime.public.useMock = false
    if (failure === 'network') request.mockRejectedValueOnce(new Error('offline'))
    else request.mockResolvedValueOnce({ cart: null })
    request.mockResolvedValueOnce(remoteCart())
    const store = useCartStore()
    const item = cartItem({ skuId: 'gid://shopify/ProductVariant/1' })
    expect(await store.addItem(item)).toEqual({ success: false })
    expect(store.items).toEqual([])
    expect(store.cartId).toBeNull()
    expect(store.isOpen).toBe(false)
    expect(await store.addItem(item)).toEqual({ success: true })
    expect(store.isOpen).toBe(true)
  })

  it('waits for cart restoration before adding and preserves the restored cart on failure', async () => {
    runtime.public.useMock = false
    localStorage.setItem('ozero_cart_v1', JSON.stringify({ cartId: 'gid://shopify/Cart/1', items: [] }))
    const restore = deferred()
    request.mockReturnValueOnce(restore.promise).mockRejectedValueOnce(new Error('offline'))
    const store = useCartStore()
    const pending = store.addItem(cartItem({ skuId: 'gid://shopify/ProductVariant/2' }))
    await nextTick()
    expect(request).toHaveBeenCalledTimes(1)
    restore.resolve(remoteCart())
    expect(await pending).toEqual({ success: false })
    expect(request).toHaveBeenLastCalledWith('/api/shopify/cart', { method: 'POST', body: { operation: 'add', cartId: 'gid://shopify/Cart/1', variantId: 'gid://shopify/ProductVariant/2', quantity: 1 } })
    expect(store.items[0]?.skuId).toBe('gid://shopify/ProductVariant/1')
    expect(store.total).toBe(22)
    expect(store.isOpen).toBe(false)
  })

  it('continues queued additions after a failed creation', async () => {
    runtime.public.useMock = false
    request.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(remoteCart())
    const store = useCartStore()
    const first = store.addItem(cartItem({ skuId: 'gid://shopify/ProductVariant/2' }))
    const second = store.addItem(cartItem({ skuId: 'gid://shopify/ProductVariant/1' }))
    expect(await first).toEqual({ success: false })
    expect(await second).toEqual({ success: true })
    expect(request).toHaveBeenLastCalledWith('/api/shopify/cart', { method: 'POST', body: { operation: 'create', variantId: 'gid://shopify/ProductVariant/1', quantity: 1, country: 'US' } })
    expect(store.items[0]?.skuId).toBe('gid://shopify/ProductVariant/1')
  })
})
