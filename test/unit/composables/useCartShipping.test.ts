// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, reactive, ref } from 'vue'
import { useCartShipping } from '../../../composables/useCartShipping'
import { useCartStore } from '../../../stores/cart'
import type { Cart } from '../../../types/cart'
import type { ShippingQuoteResponse } from '../../../types/shipping'

const { fetchQuote, fetchPolicy, runtime, market } = vi.hoisted(() => ({
  fetchQuote: vi.fn(),
  fetchPolicy: vi.fn(),
  runtime: { public: { useMock: false, shippingMode: 'fixed', shippingFixedFeeCents: 1000, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
  market: { countryCode: { value: 'US' }, checkoutEnabled: { value: true } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => market)
vi.mock('../../../services/api/shipping', () => ({
  getShippingQuote: (...args: unknown[]) => fetchQuote(...args),
  getShopifyShippingPolicy: (...args: unknown[]) => fetchPolicy(...args),
}))

const cart: Cart = {
  id: 'gid://shopify/Cart/1?key=test', buyerCountryCode: 'US', currency: 'USD', costCurrencyCodes: ['USD'],
  items: [{ id: 'gid://shopify/CartLine/1', productId: 'gid://shopify/Product/1', skuId: 'gid://shopify/ProductVariant/1', title: 'Gloves', price: 60, quantity: 1, image: '', variant: '', currency: 'USD', lineSubtotal: 60, lineTotal: 52 }],
  subtotal: 52, itemsSubtotal: 60, total: 52, discountTotal: 8,
}
const response = (): ShippingQuoteResponse => ({ cart: structuredClone(cart), estimate: { status: 'ready', source: 'shopify', amountCents: 1200, currency: 'USD', isFrom: false, groups: [], quotedAt: '2026-09-15T10:00:00Z' } })
let store: ReturnType<typeof useCartStore>
let scope: ReturnType<typeof effectScope>
let flow: ReturnType<typeof useCartShipping>

beforeEach(() => {
  localStorage.clear(); setActivePinia(createPinia()); fetchQuote.mockReset()
  runtime.public = reactive({ ...runtime.public, shippingMode: 'fixed' })
  market.countryCode = ref('US')
  store = useCartStore(); store.replaceFromShopify(structuredClone(cart))
  scope = effectScope()
  flow = scope.run(() => useCartShipping(store))!
  flow.address.value = { address1: '123 Main St', city: 'New York', provinceCode: 'NY', zip: '10001', countryCode: 'US' }
})
afterEach(() => { scope.stop(); store.$dispose() })

describe('cart shipping', () => {
  it('shows fixed fee immediately and does not send a quotation request', async () => {
    expect(flow.estimate.value.amountCents).toBe(1000)
    expect(flow.progress.value).toBeNull()
    await flow.estimateShipping()
    expect(fetchQuote).not.toHaveBeenCalled()
  })

  it('shows a quote and invalidates it immediately after address or cart changes', async () => {
    runtime.public.shippingMode = 'dynamic'
    expect(flow.estimate.value.status).toBe('needs-address')
    fetchQuote.mockResolvedValue(response())
    await flow.estimateShipping()
    expect(flow.estimate.value.amountCents).toBe(1200)
    expect(store.total).toBe(52)
    flow.address.value.zip = '10002'
    expect(flow.estimate.value.amountCents).toBeNull()
    await flow.estimateShipping()
    store.items[0]!.quantity = 2
    expect(flow.estimate.value.amountCents).toBeNull()
  })

  it('discards a late quote after an address edit and after a mode round trip', async () => {
    runtime.public.shippingMode = 'dynamic'
    let finish!: (result: ShippingQuoteResponse) => void
    fetchQuote.mockReturnValue(new Promise(resolve => { finish = resolve }))
    const pending = flow.estimateShipping()
    await vi.waitFor(() => expect(fetchQuote).toHaveBeenCalledTimes(1))
    flow.address.value.zip = '10002'
    runtime.public.shippingMode = 'fixed'; runtime.public.shippingMode = 'dynamic'
    finish(response()); await pending
    expect(flow.estimate.value.amountCents).toBeNull()
    expect(flow.estimating.value).toBe(false)
  })

  it('does not restore a cart cleared during a quote', async () => {
    runtime.public.shippingMode = 'dynamic'
    let finish!: (result: ShippingQuoteResponse) => void
    fetchQuote.mockReturnValue(new Promise(resolve => { finish = resolve }))
    const pending = flow.estimateShipping()
    await vi.waitFor(() => expect(fetchQuote).toHaveBeenCalledTimes(1))
    store.clear(); finish(response()); await pending
    expect(store.items).toHaveLength(0)
    expect(flow.estimate.value.status).toBe('empty')
  })

  it('keeps checkout usable after optional quote failure and waits for pending work', async () => {
    runtime.public.shippingMode = 'dynamic'
    let reject!: (error: Error) => void
    fetchQuote.mockReturnValue(new Promise((_resolve, fail) => { reject = fail }))
    const pending = flow.estimateShipping()
    await vi.waitFor(() => expect(fetchQuote).toHaveBeenCalledTimes(1))
    let waited = false
    const waiting = store.waitForCartWrites().then(() => { waited = true })
    await Promise.resolve(); expect(waited).toBe(false)
    reject(new Error('offline')); await pending; await waiting
    expect(store.syncError).toBe(false)
    expect(flow.estimate.value.status).toBe('unavailable')
    expect(store.total).toBe(52)
  })

  it('does not accept a response for a different buyer country', async () => {
    runtime.public.shippingMode = 'dynamic'
    fetchQuote.mockResolvedValue({ ...response(), cart: { ...cart, buyerCountryCode: 'JP' } })
    await flow.estimateShipping()
    expect(store.syncError).toBe(true)
    expect(flow.estimate.value.amountCents).toBeNull()
  })

  it('applies live Shopify shipping policy ($0 free shipping and threshold free shipping) via loadPolicy', async () => {
    fetchPolicy.mockResolvedValueOnce({
      source: 'shopify',
      policy: { mode: 'fixed', currency: 'USD', fixedFeeCents: 0, includeCarrierRates: false, freeShipping: null },
    })
    await flow.loadPolicy('US', true)
    expect(flow.estimate.value.status).toBe('ready')
    expect(flow.estimate.value.amountCents).toBe(0)

    fetchPolicy.mockResolvedValueOnce({
      source: 'shopify',
      policy: {
        mode: 'fixed',
        currency: 'USD',
        fixedFeeCents: 1000,
        includeCarrierRates: false,
        freeShipping: { thresholdCents: 6000, currency: 'USD', countries: ['US'], basis: 'after-discounts' },
      },
    })
    await flow.loadPolicy('US', true)
    // Cart itemsSubtotal is $60 minus $8 discount = $52, below $60 threshold -> $10 fee + $8 remaining
    expect(flow.estimate.value.amountCents).toBe(1000)
    expect(flow.progress.value?.remainingCents).toBe(800)

    store.replaceFromShopify({
      ...cart,
      items: [{ ...cart.items[0]!, price: 70, lineSubtotal: 70, lineTotal: 70 }],
      subtotal: 70,
      itemsSubtotal: 70,
      discountTotal: 0,
      total: 70,
    })
    // Above $60 threshold -> $0 shipping
    expect(flow.estimate.value.amountCents).toBe(0)
    expect(flow.progress.value?.remainingCents).toBe(0)
  })
})
