import type {
  ShippingPolicy,
  ShippingQuoteRequest,
  ShippingQuoteResponse,
  ShippingSelectOptionRequest,
} from '~~/types/shipping'

export interface ShopifyShippingPolicyResponse {
  policy: ShippingPolicy
  source: 'shopify' | 'fallback'
}

export function getShippingQuote(request: ShippingQuoteRequest): Promise<ShippingQuoteResponse> {
  return $fetch<ShippingQuoteResponse>('/api/shopify/shipping', { method: 'POST', body: request })
}

export function selectShippingOptions(request: ShippingSelectOptionRequest): Promise<ShippingQuoteResponse> {
  return $fetch<ShippingQuoteResponse>('/api/shopify/shipping/select', { method: 'POST', body: request })
}

export function getShopifyShippingPolicy(country: string): Promise<ShopifyShippingPolicyResponse> {
  return $fetch<ShopifyShippingPolicyResponse>('/api/shopify/shipping-policy', {
    method: 'GET',
    query: { country },
  })
}
