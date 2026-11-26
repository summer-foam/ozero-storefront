import type { FreeShippingPolicy, FreeShippingProgress, ShippingEstimate, ShippingPolicy } from '../types/shipping'

export function moneyToCents(value: number): number | null {
  if (!Number.isFinite(value) || value < 0) return null
  const result = Math.round((value + Number.EPSILON) * 100)
  return Number.isSafeInteger(result) ? result : null
}

export function emptyShippingEstimate(
  status: ShippingEstimate['status'],
  reason?: ShippingEstimate['reason'],
  currency = 'USD',
): ShippingEstimate {
  return { status, source: null, amountCents: null, currency, isFrom: false, groups: [], ...(reason ? { reason } : {}) }
}

export function estimateFixedShipping(
  policy: ShippingPolicy,
  cart: { count: number; currency: string; countryCode?: string; subtotal?: number; discount?: number },
): ShippingEstimate {
  const currency = /^[A-Z]{3}$/.test(cart.currency) ? cart.currency : 'USD'
  if (!cart.count) return emptyShippingEstimate('empty', undefined, currency)
  if (policy.mode === 'dynamic') return emptyShippingEstimate('needs-address', undefined, currency)
  if (cart.currency !== policy.currency) return emptyShippingEstimate('unavailable', 'currency', currency)
  if (policy.mode !== 'fixed' || policy.fixedFeeCents == null) return emptyShippingEstimate('unavailable', 'disabled', currency)
  if (
    policy.freeShipping
    && cart.countryCode
    && cart.subtotal != null
    && cart.discount != null
  ) {
    const progress = calculateShippingProgress(policy.freeShipping, {
      count: cart.count,
      currency: cart.currency,
      countryCode: cart.countryCode,
      subtotal: cart.subtotal,
      discount: cart.discount,
    })
    if (progress && progress.remainingCents === 0) {
      return { status: 'ready', source: 'policy', amountCents: 0, currency: 'USD', isFrom: false, groups: [] }
    }
  }
  return { status: 'ready', source: 'policy', amountCents: policy.fixedFeeCents, currency: 'USD', isFrom: false, groups: [] }
}

/** Separate from Shopify total: item discounts are already authoritative; tax is excluded. */
export function shippingDisplayTotal(subtotal: number, discount: number, shippingCents: number | null): number | null {
  const subtotalCents = moneyToCents(subtotal)
  const discountCents = moneyToCents(discount)
  if (subtotalCents == null || discountCents == null || discountCents > subtotalCents
    || (shippingCents != null && (!Number.isSafeInteger(shippingCents) || shippingCents < 0))) return null
  const amount = subtotalCents - discountCents + (shippingCents ?? 0)
  return Number.isSafeInteger(amount) ? amount / 100 : null
}

export function calculateShippingProgress(policy: FreeShippingPolicy | null, cart: {
  count: number; currency: string; countryCode: string; subtotal: number; discount: number
}): FreeShippingProgress | null {
  if (!policy || !cart.count || cart.currency !== policy.currency || !policy.countries.includes(cart.countryCode)) return null
  const eligible = shippingDisplayTotal(cart.subtotal, policy.basis === 'after-discounts' ? cart.discount : 0, null)
  const eligibleCents = eligible == null ? null : moneyToCents(eligible)
  if (eligibleCents == null) return null
  return {
    remainingCents: Math.max(0, policy.thresholdCents - eligibleCents),
    progress: Math.min(1, eligibleCents / policy.thresholdCents),
    countryCode: cart.countryCode,
  }
}
