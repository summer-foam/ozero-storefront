import type { GuestOrder, GuestOrderLookupInput } from './guest-order'

export type CheckoutKitStatus = 'idle' | 'preparing' | 'ready' | 'opening' | 'active' | 'unconfirmed' | 'error' | 'closed' | 'completed'

/** Client completion acknowledgement only; this is not proof of payment. */
export interface CheckoutKitReceipt {
  label?: string
  orderUrl?: string
  guestLookup?: Omit<GuestOrderLookupInput, 'captchaToken'>
}

export interface CheckoutKitState {
  status: CheckoutKitStatus
  events: string[]
  receipt?: CheckoutKitReceipt
}

export interface CheckoutKitResult {
  status: 'closed' | 'completed'
  receipt?: CheckoutKitReceipt
}

export interface VerifiedShippingSummary {
  city?: string
  provinceCode?: string
  countryCode?: string
}

export interface VerifiedOrderReceipt {
  verified: true
  verifiedAt: string
  order: GuestOrder
  shippingSummary?: VerifiedShippingSummary
}

export interface CheckoutReceiptResponse {
  status: 'verified' | 'pending' | 'unavailable'
  receipt: VerifiedOrderReceipt | null
  retryAfterMs?: number
}
