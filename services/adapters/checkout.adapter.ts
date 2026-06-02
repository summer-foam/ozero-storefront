import type { CheckoutSummary } from '~~/types/checkout'

export function mapCheckoutSummary(raw: any): CheckoutSummary {
  return {
    subtotal: Number(raw?.subtotal ?? 0),
    shipping: Number(raw?.shipping ?? 0),
    total: Number(raw?.total ?? 0)
  }
}
