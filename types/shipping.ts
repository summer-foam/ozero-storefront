import type { Cart } from './cart'

export interface ShippingAddress {
  address1: string
  address2?: string
  city: string
  provinceCode?: string
  zip: string
  countryCode: string
}

export interface FreeShippingPolicy {
  thresholdCents: number
  currency: 'USD'
  countries: string[]
  basis: 'before-discounts' | 'after-discounts'
}

export interface ShippingPolicy {
  mode: 'fixed' | 'dynamic' | 'checkout'
  currency: 'USD'
  fixedFeeCents: number | null
  includeCarrierRates: boolean
  freeShipping: FreeShippingPolicy | null
}

export interface ShippingOption {
  handle: string
  title: string
  amountCents: number
}

export interface ShippingGroup {
  id: string
  selectedHandle?: string
  options: ShippingOption[]
}

export interface ShippingEstimate {
  status: 'empty' | 'needs-address' | 'loading' | 'ready' | 'unavailable'
  source: 'policy' | 'shopify' | null
  amountCents: number | null
  currency: string
  isFrom: boolean
  groups: ShippingGroup[]
  quotedAt?: string
  reason?: 'disabled' | 'no-options' | 'invalid-rates' | 'request-failed' | 'currency' | 'stale'
}

export interface FreeShippingProgress {
  remainingCents: number
  progress: number
  countryCode: string
}

export interface ShippingQuoteRequest {
  cartId: string
  country: string
  language: string
  expectedBuyerCountryCode?: string
  address: ShippingAddress
}

export interface ShippingOptionSelection {
  deliveryGroupId: string
  deliveryOptionHandle: string
}

export interface ShippingSelectOptionRequest {
  cartId: string
  country: string
  language: string
  expectedBuyerCountryCode?: string
  selectedDeliveryOptions: ShippingOptionSelection[]
}

export interface ShippingQuoteResponse {
  cart: Cart | null
  estimate: ShippingEstimate
}
