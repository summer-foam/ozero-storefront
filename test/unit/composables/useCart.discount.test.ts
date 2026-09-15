// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useCart } from '../../../composables/useCart'
import { useCartStore } from '../../../stores/cart'
import type { Cart } from '../../../types/cart'

const { request, navigate, notify, runtime, market } = vi.hoisted(() => ({
  request: vi.fn(), navigate: vi.fn(), notify: { success: vi.fn(), warning: vi.fn() },
  runtime: { public: { useMock: false, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
  market: { countryCode: { value: 'US' }, language: { value: 'EN' }, checkoutEnabled: { value: true } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => market)
mockNuxtImport('navigateTo', () => navigate)
mockNuxtImport('useNotify', () => () => notify)
mockNuxtImport('useI18n', () => () => ({ t: (key: string) => key }))
vi.stubGlobal('$fetch', (url: string, options: unknown) => url === '/api/shopify/auth/session'
  ? Promise.resolve({ user: null, sessionKey: null }) : request(url, options))

const base: Cart = { buyerCountryCode: 'US', id: 'gid://shopify/Cart/1', checkoutUrl: 'https://store.myshopify.com/cart/c/fresh',
  items: [{ id: 'gid://shopify/CartLine/1', productId: 'gid://shopify/Product/1', skuId: 'gid://shopify/ProductVariant/1', title: 'Gloves', quantity: 1, price: 40, originalPrice: 50, image: '', variant: '', currency: 'USD', lineSubtotal: 40, lineTotal: 40 }],
  currency: 'USD', subtotal: 40, itemsSubtotal: 40, total: 40, discountCodes: [], discounts: [], discountTotal: 0,
}
const discounted: Cart = { ...base, total: 36, discountTotal: 4, discountCodes: [{ code: 'SAVE', applicable: true }], discounts: [{ code: 'SAVE', source: 'code', target: 'items', amount: 4 }] }

function setup(cart: Cart = base) {
  const store = useCartStore()
  store.replaceFromShopify(structuredClone(cart))
  return { store, flow: useCart() }
}

beforeEach(() => {
  localStorage.clear(); setActivePinia(createPinia()); request.mockReset(); navigate.mockReset(); notify.success.mockReset()
  market.countryCode = ref('US')
})

describe('Shopify promo codes', () => {
  it('applies a trimmed code through Shopify and uses authoritative totals', async () => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: base }).mockResolvedValueOnce({ cart: discounted })
    flow.couponCode.value = ' SAVE '
    await flow.applyCoupon()
    expect(request).toHaveBeenLastCalledWith('/api/shopify/cart', { method: 'POST', body: { operation: 'discount', cartId: base.id, discountCodes: ['SAVE'], country: 'US', language: 'EN', expectedBuyerCountryCode: 'US' } })
    expect(flow.discountCodes.value).toEqual([{ code: 'SAVE', applicable: true }])
    expect(flow.grandTotal.value).toBe(36)
    expect(flow.discountTotal.value).toBe(4)
    expect(flow.shippingFee.value).toBe(10)
    expect(flow.displayTotal.value).toBe(46)
    expect(notify.success).toHaveBeenCalledTimes(1)
  })

  it('restores codes without toasts and updates applicability after cart replacement', () => {
    const { flow, store } = setup(discounted)
    expect(flow.discountCodes.value[0]?.applicable).toBe(true)
    store.replaceFromShopify({ ...base, discountCodes: [{ code: 'SAVE', applicable: false }] })
    expect(flow.discountCodes.value[0]?.applicable).toBe(false)
    expect(flow.grandTotal.value).toBe(40)
    expect(notify.success).not.toHaveBeenCalled()
  })

  it('treats HTTP success with an inapplicable code as rejection', async () => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: base }).mockResolvedValueOnce({ cart: { ...base, discountCodes: [{ code: 'BAD', applicable: false }] } })
    flow.couponCode.value = 'BAD'; await flow.applyCoupon()
    expect(flow.couponError.value).toBe('commerce.cart.promo.invalid')
    expect(flow.discountCodes.value).toEqual([{ code: 'BAD', applicable: false }])
    expect(notify.success).not.toHaveBeenCalled()
  })

  it('removes only the selected code and leaves automatic discounts and other codes', async () => {
    const multiple = { ...discounted, discountCodes: [{ code: 'SAVE', applicable: true }, { code: 'SHIP', applicable: true }] }
    const remaining = { ...base, total: 35, discountTotal: 5, discountCodes: [{ code: 'SHIP', applicable: true }], discounts: [{ source: 'automatic' as const, target: 'items' as const, amount: 5 }] }
    const { flow } = setup(multiple)
    request.mockResolvedValueOnce({ cart: multiple }).mockResolvedValueOnce({ cart: remaining })
    await flow.removeCoupon('save')
    expect(request.mock.calls.at(-1)?.[1].body.discountCodes).toEqual(['SHIP'])
    expect(flow.grandTotal.value).toBe(35)
    expect(flow.discountCodes.value).toEqual([{ code: 'SHIP', applicable: true }])
  })

  it('retains confirmed codes on failed removal and recovers by remote reconciliation', async () => {
    const { flow, store } = setup(discounted)
    request.mockResolvedValueOnce({ cart: discounted }).mockRejectedValueOnce(new Error('offline'))
    await flow.removeCoupon('SAVE')
    expect(flow.discountCodes.value[0]?.code).toBe('SAVE')
    expect(flow.couponError.value).toBe('commerce.cart.promo.unavailable')
    expect(store.syncError).toBe(true)
    request.mockResolvedValueOnce({ cart: base })
    await store.syncRemoteCart(base.id!)
    expect(store.syncError).toBe(false)
    expect(flow.discountCodes.value).toEqual([])
  })

  it('ignores empty input and coalesces a duplicate submission', async () => {
    const { flow } = setup()
    await flow.applyCoupon()
    expect(request).not.toHaveBeenCalled()
    request.mockResolvedValueOnce({ cart: base }).mockResolvedValueOnce({ cart: discounted })
    flow.couponCode.value = 'SAVE'
    await Promise.all([flow.applyCoupon(), flow.applyCoupon()])
    expect(request.mock.calls.filter(call => call[1].body.operation === 'discount')).toHaveLength(1)
  })

  it('waits for a discount write before obtaining the checkout URL', async () => {
    const { flow } = setup()
    let finish!: (value: unknown) => void
    request.mockResolvedValueOnce({ cart: base }).mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
      .mockResolvedValueOnce({ cart: discounted }).mockResolvedValueOnce({ cart: discounted, checkoutUrl: base.checkoutUrl })
    flow.couponCode.value = 'SAVE'
    const applying = flow.applyCoupon()
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
    const checkingOut = flow.proceedToCheckout()
    await Promise.resolve()
    expect(navigate).not.toHaveBeenCalled()
    finish({ cart: discounted })
    await applying
    expect(await checkingOut).toBe(true)
    expect(request.mock.calls.map(call => call[1].body.operation ?? 'checkout')).toEqual(['buyerIdentity', 'discount', 'buyerIdentity', 'checkout'])
  })

  it('does not restore a cleared cart from a late discount response', async () => {
    const { flow, store } = setup()
    let finish!: (value: unknown) => void
    request.mockResolvedValueOnce({ cart: base }).mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    flow.couponCode.value = 'SAVE'
    const applying = flow.applyCoupon()
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
    store.clear()
    finish({ cart: discounted })
    await applying
    expect(store.items).toEqual([])
    expect(store.cartId).toBeNull()
    expect(flow.discountCodes.value).toEqual([])
    expect(notify.success).not.toHaveBeenCalled()
  })

  it('does not navigate if the market switches away and back during checkout', async () => {
    const { flow } = setup()
    request.mockResolvedValueOnce({ cart: base }).mockImplementationOnce(async () => {
      market.countryCode.value = 'JP'
      await nextTick()
      market.countryCode.value = 'US'
      await nextTick()
      return { cart: base, checkoutUrl: base.checkoutUrl }
    }).mockResolvedValue({ cart: base })
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(navigate).not.toHaveBeenCalled()
  })

  it('reconciles the final market after checkout is aborted by a locale change', async () => {
    const { flow, store } = setup()
    const japanese: Cart = { ...base, buyerCountryCode: 'JP', currency: 'USD', total: 40, itemsSubtotal: 40,
      items: [{ ...base.items[0]!, currency: 'USD', price: 40, lineSubtotal: 40, lineTotal: 40 }] }
    request.mockResolvedValueOnce({ cart: base }).mockImplementationOnce(async () => {
      market.countryCode.value = 'JP'
      await nextTick()
      return { cart: base, checkoutUrl: base.checkoutUrl }
    }).mockResolvedValueOnce({ cart: japanese })
    expect(await flow.proceedToCheckout()).toBe(false)
    expect(navigate).not.toHaveBeenCalled()
    expect(store.currency).toBe('USD')
    expect(flow.grandTotal.value).toBe(40)
    expect(request.mock.calls.at(-1)?.[1].body.buyerIdentity).toEqual({ countryCode: 'JP' })
  })
})
