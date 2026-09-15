import { describe, expect, it } from 'vitest'
import { readShippingPolicy } from '../../../config/shipping-policy'
import { calculateShippingProgress, estimateFixedShipping, shippingDisplayTotal, moneyToCents } from '../../../utils/shipping'

describe('shipping display policies', () => {
  it('defaults to USD 10 per order and no free-shipping policy', () => {
    const policy = readShippingPolicy({})
    expect(policy).toEqual({ mode: 'fixed', currency: 'USD', fixedFeeCents: 1000, includeCarrierRates: false, freeShipping: null })
    expect(estimateFixedShipping(policy, { count: 5, currency: 'USD' }).amountCents).toBe(1000)
  })

  it.each([-1, 'garbage', '', '1.25', true])('does not silently make malformed fixed fees free: %s', (shippingFixedFeeCents) => {
    const result = estimateFixedShipping(readShippingPolicy({ shippingFixedFeeCents }), { count: 1, currency: 'USD' })
    expect(result.amountCents).toBeNull()
    expect(result.status).toBe('unavailable')
  })

  it('distinguishes explicit zero, unknown, currency mismatch and empty carts', () => {
    const policy = readShippingPolicy({ shippingFixedFeeCents: '0' })
    expect(estimateFixedShipping(policy, { count: 1, currency: 'USD' }).amountCents).toBe(0)
    expect(estimateFixedShipping(policy, { count: 1, currency: 'CAD' }).reason).toBe('currency')
    expect(estimateFixedShipping(policy, { count: 0, currency: 'USD' }).status).toBe('empty')
    expect(estimateFixedShipping(readShippingPolicy({ shippingMode: 'dynamic' }), { count: 1, currency: 'USD' }).status).toBe('needs-address')
    expect(readShippingPolicy({ shippingMode: 'typo' }).mode).toBe('checkout')
  })

  it('calculates a separate pretax display total without using Shopify total or compare-at savings', () => {
    expect(shippingDisplayTotal(60, 8, 1000)).toBe(62)
    expect(shippingDisplayTotal(40, 0, 1000)).toBe(50)
    expect(shippingDisplayTotal(60, 8, null)).toBe(52)
    expect(shippingDisplayTotal(0.3, 0.1, 1000)).toBe(10.2)
    expect(shippingDisplayTotal(Number.NaN, 0, 1000)).toBeNull()
    expect(shippingDisplayTotal(10, 11, 1000)).toBeNull()
    expect(moneyToCents(-1)).toBeNull()
  })

  it('shows progress only for explicit matching all-product USD policies', () => {
    const input = { currency: 'USD', countryCode: 'US', subtotal: 60, discount: 8, count: 2 }
    expect(calculateShippingProgress(null, input)).toBeNull()
    const freeShipping = readShippingPolicy({ shippingFreePolicy: JSON.stringify({ thresholdCents: 7500, currency: 'USD', countries: ['US'], basis: 'after-discounts' }) }).freeShipping
    expect(calculateShippingProgress(freeShipping, input)).toEqual({ remainingCents: 2300, progress: 52 / 75, countryCode: 'US' })
    expect(calculateShippingProgress(freeShipping, { ...input, countryCode: 'JP' })).toBeNull()
    expect(calculateShippingProgress(freeShipping, { ...input, currency: 'CAD' })).toBeNull()
    expect(calculateShippingProgress(freeShipping, { ...input, count: 0 })).toBeNull()
    expect(calculateShippingProgress(freeShipping, { ...input, subtotal: 90 })).toEqual({ remainingCents: 0, progress: 1, countryCode: 'US' })
  })

  it('rejects unspecified, zero and unsupported eligibility instead of promising free shipping', () => {
    const free = { thresholdCents: 7500, currency: 'USD', countries: ['US'], basis: 'before-discounts' }
    expect(readShippingPolicy({ shippingFreePolicy: '{' }).freeShipping).toBeNull()
    expect(readShippingPolicy({ shippingFreePolicy: { ...free, thresholdCents: 0 } }).freeShipping).toBeNull()
    expect(readShippingPolicy({ shippingFreePolicy: { ...free, excludedProducts: ['1'] } }).freeShipping).toBeNull()
    expect(readShippingPolicy({ shippingFreePolicy: { ...free, countries: [] } }).freeShipping).toBeNull()
    expect(readShippingPolicy({ shippingIncludeCarrierRates: 'false' }).includeCarrierRates).toBe(false)
  })
})
