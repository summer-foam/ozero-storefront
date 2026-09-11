// @vitest-environment nuxt

import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCart } from '../../../composables/useCart'
import { useCartStore } from '../../../stores/cart'
import type { CartItem } from '../../../types/cart'
import { mount } from '@vue/test-utils'

const item: CartItem = {
  id: 'line-1',
  productId: 'product-1',
  skuId: 'sku-1',
  title: 'Glove - Black / M',
  quantity: 1,
  price: 40,
  image: '/glove.jpg',
  variant: 'Black / M',
  currency: 'USD',
  originalPrice: 50,
}

describe('useCart', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('loads shipping, applies a coupon, and calculates cart totals', async () => {
    const store = useCartStore()
    store.addItem(item)
    let cart!: ReturnType<typeof useCart>
    const wrapper = mount({ setup() { cart = useCart(); return () => null } })

    await cart.loadShipping()
    cart.couponCode.value = 'SAVE10'
    await cart.applyCoupon()

    expect(cart.appliedCoupon.value).toMatchObject({ code: 'SAVE10', discountAmount: 4 })
    expect(cart.amountToFreeShip.value).toBe(10)
    expect(cart.freeShipProgress.value).toBe(0.8)
    expect(cart.discountTotal.value).toBe(4)
    expect(cart.shippingFee.value).toBe(6.99)
    expect(cart.grandTotal.value).toBe(42.99)
    wrapper.unmount()
  })
})
