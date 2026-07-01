import type { CheckoutPaymentProvider } from '~~/types/checkout'

export interface ExpressPaymentRequest {
  provider: CheckoutPaymentProvider
  amount?: number
  currency?: string
  email?: string
  products?: unknown[]
}

export interface PaymentStatusRequest {
  provider: CheckoutPaymentProvider
  paymentId?: string
  orderNumber?: string
}

export async function createStripePaymentIntent(body: Record<string, unknown>) {
  return createApiClient()('/StripePay/CreatePaymentIntent', {
    method: 'POST',
    body
  })
}

export async function createPayPalCheckout(body: Record<string, unknown>) {
  return createApiClient()('/PayPal/CreatePayPalCheckout', {
    method: 'POST',
    body
  })
}

export async function createExpressPayment(body: ExpressPaymentRequest) {
  return $fetch('/api/payment/express', {
    method: 'POST',
    body,
  })
}

export async function getPaymentStatus(query: PaymentStatusRequest) {
  return $fetch('/api/payment/status', {
    method: 'GET',
    query,
  })
}
