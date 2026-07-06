import type { CartItem, CartReconResult } from '~~/types/cart'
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

function shouldUseMock(): boolean {
  try {
    return !!useRuntimeConfig().public.useMock
  } catch {
    return true
  }
}

export async function getShoppingCart(body: Record<string, unknown>) {
  if (shouldUseMock()) return reconFixture

  return createApiClient()('/ShoppingCart/GetShoppingCartDataSource', {
    method: 'POST',
    body
  })
}

export async function insertCart(body: Record<string, unknown>) {
  if (shouldUseMock()) return { ok: true, body }

  return createApiClient()('/ShoppingCart/InsertCart', {
    method: 'POST',
    body
  })
}

export async function insertVisitorsCart(visitorsLogo: string) {
  const body = { visitorsLogo }
  if (shouldUseMock()) return { ok: true, body }

  return createApiClient()('/ShoppingCart/InsertVisitorsCart', {
    method: 'POST',
    body,
  })
}

export async function validateCoupon(code: string, subtotal: number): Promise<CouponValidationResult> {
  const normalizedCode = code.trim().toUpperCase()

  if (shouldUseMock()) {
    const fixture = (couponFixture as Record<string, CouponValidationResult>)[normalizedCode]
    if (!fixture?.valid) {
      return {
        valid: false,
        code: normalizedCode,
        message: fixture?.message ?? 'Enter a valid promo code.',
      }
    }

    const discountAmount = fixture.discountType === 'percent'
      ? subtotal * ((fixture.discountValue ?? 0) / 100)
      : fixture.discountType === 'fixed'
        ? Math.min(subtotal, fixture.discountValue ?? 0)
        : 0

    return {
      ...fixture,
      code: normalizedCode,
      discountAmount,
    }
  }

  // TODO(phase2): integrate PUT /api/coupons/exchangeCoupons and
  // POST /api/Coupons/CouponDiscountAmount after createApiClient injects token.
  return { valid: false, code: normalizedCode, message: 'Promo codes are unavailable right now.' }
}

export async function getShippingEstimate(_subtotal: number): Promise<ShippingEstimate> {
  if (shouldUseMock()) return shippingFixture as ShippingEstimate

  // TODO(phase2): evaluate public GET /api/Home/GetEstimatedTaxesFee before
  // falling back to login-required POST /api/Logistics/GetShippingMethodList.
  return shippingFixture as ShippingEstimate
}

export async function reconcileCart(items: CartItem[], visitorsLogo: string): Promise<CartReconResult> {
  if (shouldUseMock()) return mapCartRecon(reconFixture)

  const raw = await getShoppingCart({
    shoppingCartParams: items.map(item => ({
      skuId: item.skuId,
      quantity: item.quantity,
    })),
    visitorsLogo,
  })

  // TODO(phase2): POST /api/ShoppingCart/GetShoppingCartDataSource is public
  // for guests through visitorsLogo, so it can be connected before token work.
  return mapCartRecon(raw)
}
