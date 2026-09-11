import type { CartReconResult } from '~~/types/cart'
import { mapCartRecon } from '~~/services/adapters/cart.adapter'
import couponFixture from '~~/services/mocks/coupons.fixture.json'
import shippingFixture from '~~/services/mocks/shipping-estimate.fixture.json'
import reconFixture from '~~/services/mocks/cart-recon.fixture.json'

export interface CouponValidationResult {
  valid: boolean
  code?: string
  message?: string
  discountType?: 'percent' | 'fixed' | 'free_shipping'
  discountValue?: number
  discountAmount?: number
}

export interface ShippingEstimate {
  threshold: number
  fee: number
  currency: string
}

// Local preview helpers; Shopify owns live discounts, shipping and reconciliation.
export async function validateCoupon(code: string, subtotal: number): Promise<CouponValidationResult> {
  const normalizedCode = code.trim().toUpperCase()
  const fixture = (couponFixture as Record<string, CouponValidationResult>)[normalizedCode]
  if (!fixture?.valid) {
    return { valid: false, code: normalizedCode, message: fixture?.message ?? 'Enter a valid promo code.' }
  }
  const discountAmount = fixture.discountType === 'percent'
    ? subtotal * ((fixture.discountValue ?? 0) / 100)
    : fixture.discountType === 'fixed' ? Math.min(subtotal, fixture.discountValue ?? 0) : 0
  return { ...fixture, code: normalizedCode, discountAmount }
}

export async function getShippingEstimate(_subtotal: number): Promise<ShippingEstimate> {
  return shippingFixture as ShippingEstimate
}

export async function reconcileCart(): Promise<CartReconResult> {
  return mapCartRecon(reconFixture)
}
