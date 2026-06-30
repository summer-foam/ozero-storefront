export type CheckoutStep = 'contact' | 'shipping' | 'payment' | 'review'

export interface CheckoutContact {
  email: string
  acceptsMarketing: boolean
}

export interface CheckoutAddress {
  country: string
  firstName: string
  lastName: string
  address1: string
  address2: string
  city: string
  state: string
  zipCode: string
  phone: string
}

export interface CheckoutShippingMethod {
  id: string
  label: string
  description: string
  price: number
  minDays?: number
  maxDays?: number
  shippingType?: number
  supportedCountriesId?: number
}

export type CheckoutPaymentProvider = 'stripe' | 'paypal'

export interface CheckoutHandlingFees {
  paypal: number
  stripe: number
}

export interface CheckoutSummary {
  subtotal: number
  discount: number
  shipping: number
  tax: number
  total: number
  currency: string
  handlingFees?: CheckoutHandlingFees
}

export interface CheckoutStateSnapshot {
  contact: CheckoutContact
  address: CheckoutAddress
  shippingMethodId: string
  paymentProvider: CheckoutPaymentProvider | null
}

export interface CheckoutOrderDraft {
  orderNumber: string
  securityCode: string
  email: string
  paymentProvider: CheckoutPaymentProvider
  total: number
  currency: string
  mock: boolean
}
