import type { CheckoutPaymentProvider } from './checkout'

export type PaymentMode = 'standard' | 'express'

export interface PaymentSession {
  provider: CheckoutPaymentProvider
  mode: PaymentMode
  paymentId: string
  orderCode: string
  redirectUrl: string
  clientSecret: string
  sessionClientSecret?: string
  status: string
  mock: boolean
}

export interface PaymentStatusResult {
  provider: CheckoutPaymentProvider
  paymentId?: string
  status: string
  orderNumber: string
  email: string
  amount?: number
  currency: string
  createdAt?: string
  mock: boolean
}

export interface PaymentResult {
  status: string
  redirectUrl?: string
}
