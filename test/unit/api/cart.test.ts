import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getShippingEstimate, reconcileCart, validateCoupon } from '../../../services/api/cart'
import type { CartItem } from '../../../types/cart'

const item: CartItem = {
  id: 'line-1',
  productId: 'product-1',
  skuId: 'sku-1',
  title: 'Glove - Black / M',
  quantity: 1,
  price: 20,
  image: '/glove.jpg',
  variant: 'Black / M',
  currency: 'USD',
}

describe('cart api mock layer', () => {
  beforeEach(() => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock: true } }))
  })

  it('validates known coupon codes and rejects unknown codes', async () => {
    await expect(validateCoupon('save10', 100)).resolves.toMatchObject({
      valid: true,
      code: 'SAVE10',
      discountType: 'percent',
      discountValue: 10,
      discountAmount: 10,
    })

    await expect(validateCoupon('nope', 100)).resolves.toMatchObject({
      valid: false,
    })
  })

  it('returns the mock shipping estimate', async () => {
    await expect(getShippingEstimate(20)).resolves.toEqual({
      threshold: 50,
      fee: 6.99,
      currency: 'USD',
    })
  })

  it('returns the mock cart reconciliation result', async () => {
    await expect(reconcileCart([item], 'visitor-1')).resolves.toMatchObject({
      ok: false,
      changes: [
        { skuId: 'sku-price-change', type: 'price' },
        { skuId: 'sku-low-stock', type: 'stock' },
        { skuId: 'sku-removed', type: 'removed' },
      ],
    })
  })
})
