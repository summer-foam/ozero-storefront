// @vitest-environment nuxt

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { useCartStore } from '../../../stores/cart'
import type { CartItem } from '../../../types/cart'
import type { ShopifyCartResponse } from '../../../services/api/shopify-cart'

const { request, runtime, market } = vi.hoisted(() => ({
  request: vi.fn(), runtime: { public: { useMock: true, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
  market: { countryCode: { value: 'US' } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => market)
vi.stubGlobal('$fetch', request)

function deferred() {
  let resolve!: (value: ShopifyCartResponse) => void
  const promise = new Promise<ShopifyCartResponse>(done => { resolve = done })
  return { promise, resolve }
}

function remoteCart(items = [cartItem({ skuId: 'gid://shopify/ProductVariant/1' })]): ShopifyCartResponse {
  return { cart: { id: 'gid://shopify/Cart/1', checkoutUrl: 'https://shop.test/checkout', buyerCountryCode: 'US', items, currency: 'USD', subtotal: 20, total: 22, taxTotal: 2 } }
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
  it('keeps the original line until a variant replacement is confirmed and adopts server totals', async () => {
    runtime.public.useMock = false
    const store = useCartStore()
    const original = cartItem({ id: 'gid://shopify/CartLine/1', skuId: 'gid://shopify/ProductVariant/1', quantity: 3 })
    store.replaceFromShopify(remoteCart([original]).cart!)
    const pending = deferred()
    request.mockReturnValueOnce(pending.promise)
    const replacement = { ...original, skuId: 'gid://shopify/ProductVariant/2', price: 30 }
    const operation = store.updateVariant(original.id, replacement)
    await nextTick()
    expect(store.items[0]?.skuId).toBe(original.skuId)
    expect(store.updating).toBe(true)
    expect(request.mock.calls[0]?.[1].body).toMatchObject({ operation: 'update', lineId: original.id, variantId: replacement.skuId, quantity: 3 })
    pending.resolve({ cart: { ...remoteCart([replacement]).cart!, total: 90 } })
    await expect(operation).resolves.toBe(true)
    expect(store.items[0]?.skuId).toBe(replacement.skuId)
    expect(store.total).toBe(90)
  })

  it('retains the cart line if confirmed removal fails', async () => {
    runtime.public.useMock = false
    const store = useCartStore()
    const original = cartItem({ id: 'gid://shopify/CartLine/1', skuId: 'gid://shopify/ProductVariant/1' })
    store.replaceFromShopify(remoteCart([original]).cart!)
    request.mockRejectedValueOnce(new Error('offline'))
    await expect(store.removeLine(original.id)).resolves.toBe(false)
    expect(store.items).toEqual([original])
    expect(store.syncError).toBe(true)
  })

  it('adopts a merged target variant without losing quantities or creating a second mutation', async () => {
    runtime.public.useMock = false
    const store = useCartStore()
    const original = cartItem({ id: 'gid://shopify/CartLine/1', skuId: 'gid://shopify/ProductVariant/1', quantity: 3 })
    const target = cartItem({ id: 'gid://shopify/CartLine/2', skuId: 'gid://shopify/ProductVariant/2', quantity: 2 })
    store.replaceFromShopify(remoteCart([original, target]).cart!)
    request.mockResolvedValueOnce(remoteCart([{ ...target, quantity: 5 }]))
    expect(await store.updateVariant(original.id, target)).toBe(true)
    expect(store.items).toEqual([{ ...target, quantity: 5 }])
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('discards an in-flight variant response after the cart is cleared', async () => {
    runtime.public.useMock = false
    const store = useCartStore()
    const original = cartItem({ id: 'gid://shopify/CartLine/1', skuId: 'gid://shopify/ProductVariant/1' })
    const replacement = { ...original, skuId: 'gid://shopify/ProductVariant/2' }
    store.replaceFromShopify(remoteCart([original]).cart!)
    const pending = deferred()
    request.mockReturnValueOnce(pending.promise)
    const operation = store.updateVariant(original.id, replacement)
    await nextTick()
    store.clear()
    pending.resolve(remoteCart([replacement]))
    expect(await operation).toBe(false)
    expect(store.items).toEqual([])
    expect(store.cartId).toBeNull()
  })

  it('does not report full success when Shopify reduces the replacement quantity', async () => {
    runtime.public.useMock = false
    const store = useCartStore()
    const original = cartItem({ id: 'gid://shopify/CartLine/1', skuId: 'gid://shopify/ProductVariant/1', quantity: 3 })
    const replacement = { ...original, skuId: 'gid://shopify/ProductVariant/2' }
    store.replaceFromShopify(remoteCart([original]).cart!)
    request.mockResolvedValueOnce(remoteCart([{ ...replacement, quantity: 1 }]))
    expect(await store.updateVariant(original.id, replacement)).toBe(false)
    expect(store.items[0]?.quantity).toBe(1)
    expect(store.syncError).toBe(true)
  })
  it('cancels queued additions when the cart is explicitly cleared', async () => {
    runtime.public.useMock = false
    const store = useCartStore()
    const firstResponse = deferred()
    request.mockReturnValueOnce(firstResponse.promise).mockResolvedValue(remoteCart())
    const first = store.addItem(cartItem({ skuId: 'gid://shopify/ProductVariant/1' }))
    const second = store.addItem(cartItem({ skuId: 'gid://shopify/ProductVariant/2' }))
    await nextTick()
    store.clear()
    firstResponse.resolve(remoteCart())
    await Promise.all([first, second])
    expect(store.items).toEqual([])
    expect(store.cartId).toBeNull()
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('waits for quantity and removal writes before allowing checkout to use the remote cart', async () => {
    runtime.public.useMock = false
    const store = useCartStore()
    store.replaceFromShopify(remoteCart([cartItem({ id: 'gid://shopify/CartLine/1', skuId: 'gid://shopify/ProductVariant/1' })]).cart!)
    const updating = deferred()
    request.mockReturnValueOnce(updating.promise).mockResolvedValueOnce(remoteCart([]))
    store.updateQuantity('gid://shopify/ProductVariant/1', 3)
    store.removeItem('gid://shopify/ProductVariant/1')
    let ready = false
    const waiting = store.waitForCartWrites().then(() => { ready = true })
    await Promise.resolve()
    expect(ready).toBe(false)
    updating.resolve(remoteCart([cartItem({ id: 'gid://shopify/CartLine/1', skuId: 'gid://shopify/ProductVariant/1', quantity: 3 })]))
    await waiting
    expect(store.items).toEqual([])
    expect(request.mock.calls.map(call => call[1].body.operation)).toEqual(['update', 'remove'])
  })
  it('blocks new mutations during checkout and reports a failed queued write', async () => {
    runtime.public.useMock = false
    const store = useCartStore()
    store.replaceFromShopify(remoteCart([cartItem({ id: 'gid://shopify/CartLine/1', skuId: 'gid://shopify/ProductVariant/1' })]).cart!)
    request.mockRejectedValueOnce(new Error('network secret'))
    store.updateQuantity('gid://shopify/ProductVariant/1', 2)
    await expect(store.waitForCartWrites()).resolves.toBe(false)
    store.checkoutPending = true
    store.updateQuantity('gid://shopify/ProductVariant/1', 4)
    store.removeItem('gid://shopify/ProductVariant/1')
    await expect(store.addItem(cartItem())).resolves.toEqual({ success: false })
    expect(request).toHaveBeenCalledTimes(1)
    expect(store.items).toHaveLength(1)
  })
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    runtime.public.useMock = true
    market.countryCode.value = 'US'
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
    expect(store).toMatchObject({ cartId: 'gid://shopify/Cart/1', checkoutUrl: 'https://shop.test/checkout', buyerCountryCode: 'US', total: 22, taxTotal: 2, isOpen: true })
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
    expect(request).toHaveBeenLastCalledWith('/api/shopify/cart', { method: 'POST', body: { operation: 'add', cartId: 'gid://shopify/Cart/1', variantId: secondItem.skuId, quantity: 1, country: 'US', language: 'EN' } })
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
    expect(request).toHaveBeenCalledTimes(1)
    expect(await store.addItem(cartItem({ skuId: 'gid://shopify/ProductVariant/2' }))).toEqual({ success: false })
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
    expect(request).toHaveBeenLastCalledWith('/api/shopify/cart', { method: 'POST', body: { operation: 'create', variantId: 'gid://shopify/ProductVariant/1', quantity: 1, country: 'US', language: 'EN' } })
    expect(store.items[0]?.skuId).toBe('gid://shopify/ProductVariant/1')
  })

  it('updates an existing cart to the current market before reordering and uses server prices', async () => {
    runtime.public.useMock = false
    market.countryCode.value = 'JP'
    const store = useCartStore()
    store.replaceFromShopify(remoteCart().cart!)
    const current = remoteCart([cartItem({ price: 32, currency: 'USD', skuId: 'gid://shopify/ProductVariant/1' })])
    current.cart!.currency = 'USD'; current.cart!.total = 32; current.cart!.buyerCountryCode = 'JP'
    request.mockResolvedValueOnce(current)
    expect(await store.ensureCurrentMarket()).toBe(true)
    expect(request).toHaveBeenCalledWith('/api/shopify/cart', { method: 'POST', body: { operation: 'buyerIdentity', cartId: 'gid://shopify/Cart/1', buyerIdentity: { countryCode: 'JP' }, country: 'JP', language: 'JA' } })
    expect(store.items[0]).toMatchObject({ price: 32, currency: 'USD' })
    expect(store.total).toBe(32)
  })

  it('fails market preparation without replacing the cart when Shopify does not confirm it', async () => {
    runtime.public.useMock = false
    const store = useCartStore()
    store.replaceFromShopify(remoteCart().cart!)
    request.mockRejectedValueOnce(new Error('offline'))
    expect(await store.ensureCurrentMarket()).toBe(false)
    expect(store.total).toBe(22)
    expect(store.items[0]?.price).toBe(20)
  })
})
