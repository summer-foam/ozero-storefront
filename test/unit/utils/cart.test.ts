import { describe, expect, it } from 'vitest'
import {
  calculateAmountToFreeShip,
  calculateCartDiscountTotal,
  calculateFreeShipProgress,
  calculateGrandTotal,
  calculateShippingFee,
  clampCartQuantity,
} from '../../../utils/cart'
import type { CartItem } from '../../../types/cart'

const items: CartItem[] = [
  {
    id: 'line-1',
    productId: 'product-1',
    skuId: 'sku-1',
    title: 'Glove - Black / M',
    quantity: 2,
    price: 20,
    image: '/glove.jpg',
    variant: 'Black / M',
    currency: 'USD',
    originalPrice: 30,
  },
]

describe('cart utility calculations', () => {
  it('does not deduct compare-at savings again from sale-price subtotal', () => {
    expect(calculateCartDiscountTotal(items, 5)).toBe(5)
    expect(calculateCartDiscountTotal(items)).toBe(0)
  })

  it('calculates shipping fee from the free shipping threshold', () => {
    expect(calculateShippingFee(40, { threshold: 50, fee: 6.99 })).toBe(6.99)
    expect(calculateShippingFee(50, { threshold: 50, fee: 6.99 })).toBe(0)
  })

  it('calculates grand total without allowing negative totals', () => {
    expect(calculateGrandTotal({ subtotal: 40, discount: 10, shipping: 6.99 })).toBe(36.99)
    expect(calculateGrandTotal({ subtotal: 10, discount: 20, shipping: 0 })).toBe(0)
  })

  it('calculates amount and progress toward free shipping', () => {
    expect(calculateAmountToFreeShip(35, 50)).toBe(15)
    expect(calculateAmountToFreeShip(60, 50)).toBe(0)
    expect(calculateFreeShipProgress(25, 50)).toBe(0.5)
    expect(calculateFreeShipProgress(75, 50)).toBe(1)
    expect(calculateFreeShipProgress(10, 0)).toBe(1)
  })

  it('clamps quantities using item maxQuantity when available', () => {
    expect(clampCartQuantity(0, 10)).toBe(0)
    expect(clampCartQuantity(12, 10)).toBe(10)
    expect(clampCartQuantity(4, undefined)).toBe(4)
    expect(clampCartQuantity(12, undefined)).toBe(10)
  })
})
