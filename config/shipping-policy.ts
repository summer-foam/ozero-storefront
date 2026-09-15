import type { FreeShippingPolicy, ShippingPolicy } from '../types/shipping'

function cents(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value.trim()))) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null
}

function freePolicy(value: unknown): FreeShippingPolicy | null {
  if (value == null || value === '') return null
  try {
    const input = typeof value === 'string' ? JSON.parse(value) : value
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null
    const keys = ['thresholdCents', 'currency', 'countries', 'basis']
    if (Object.keys(input).some(key => !keys.includes(key))) return null
    const threshold = cents(input.thresholdCents)
    if (threshold == null || threshold <= 0 || input.currency !== 'USD'
      || !['before-discounts', 'after-discounts'].includes(input.basis)
      || !Array.isArray(input.countries) || !input.countries.length
      || !input.countries.every((country: unknown) => typeof country === 'string' && /^[A-Z]{2}$/.test(country))) return null
    return { thresholdCents: threshold, currency: 'USD', countries: [...new Set<string>(input.countries)], basis: input.basis }
  } catch { return null }
}

/** Read on both server and browser; public runtime overrides may arrive as strings. */
export function readShippingPolicy(config: Record<string, unknown>): ShippingPolicy {
  const mode = config.shippingMode ?? 'fixed'
  return {
    mode: mode === 'fixed' || mode === 'dynamic' ? mode : 'checkout',
    currency: 'USD',
    fixedFeeCents: cents(config.shippingFixedFeeCents ?? 1000),
    includeCarrierRates: config.shippingIncludeCarrierRates === true || config.shippingIncludeCarrierRates === 'true',
    freeShipping: freePolicy(config.shippingFreePolicy),
  }
}
