import { describe, expect, it } from 'vitest'
import { getShippingEstimate, reconcileCart, validateCoupon } from '../../../services/mock/cart-api.mock'
describe('cart api mock layer', () => {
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
    await expect(reconcileCart()).resolves.toMatchObject({
      ok: false,
      changes: [
        { skuId: 'sku-price-change', type: 'price' },
        { skuId: 'sku-low-stock', type: 'stock' },
        { skuId: 'sku-removed', type: 'removed' },
      ],
    })
  })
})
