// @vitest-environment nuxt

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCheckout } from '../../../composables/useCheckout'
import { useCartStore } from '../../../stores/cart'
import type { CartItem } from '../../../types/cart'

const item: CartItem = {
  id: 'line-1',
  productId: 'product-1',
  skuId: 'sku-1',
  title: 'OZERO Glove',
  quantity: 1,
  price: 128,
  image: '/glove.jpg',
  variant: 'Black / M',
  currency: 'USD',
}

describe('useCheckout', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.stubGlobal('$fetch', vi.fn().mockResolvedValue({
      provider: 'paypal',
      mode: 'express',
      paymentId: 'PAYPAL-MOCK',
      status: 'created',
      mock: true,
    }))
  })

  it('gates steps until required data is complete', async () => {
    const checkout = useCheckout()

    expect(checkout.currentStep.value).toBe('contact')
    expect(await checkout.goToNextStep()).toBe(false)
    expect(checkout.errors.value.contact.email).toBe('Enter your email address.')

    checkout.contact.email = 'shopper@example.com'
    expect(await checkout.goToNextStep()).toBe(true)
    expect(checkout.currentStep.value).toBe('shipping')
  })

  it('updates totals when a shipping method is selected', async () => {
    const store = useCartStore()
    store.addItem(item)
    const checkout = useCheckout()

    await checkout.loadShippingMethods()
    checkout.selectShippingMethod('express')

    expect(checkout.selectedShippingMethod.value?.price).toBe(20)
    expect(checkout.summary.value).toMatchObject({
      subtotal: 128,
      shipping: 20,
      tax: 0,
      total: 148,
    })
  })

  it('starts express checkout through the local payment route', async () => {
    const store = useCartStore()
    store.addItem(item)
    const checkout = useCheckout()

    checkout.contact.email = 'shopper@example.com'
    const session = await checkout.startExpressCheckout('paypal')

    expect(session).toMatchObject({
      provider: 'paypal',
      paymentId: 'PAYPAL-MOCK',
    })
    expect(checkout.expressSession.value).toMatchObject({ provider: 'paypal' })
  })
})
