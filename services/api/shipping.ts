import type { ShippingQuoteRequest, ShippingQuoteResponse } from '~~/types/shipping'

export function getShippingQuote(request: ShippingQuoteRequest): Promise<ShippingQuoteResponse> {
  return $fetch<ShippingQuoteResponse>('/api/shopify/shipping', { method: 'POST', body: request })
}
