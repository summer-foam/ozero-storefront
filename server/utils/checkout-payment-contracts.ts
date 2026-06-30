import type { CheckoutOrderDraft, CheckoutPaymentProvider } from '~~/types/checkout'
import type { PaymentSession, PaymentStatusResult } from '~~/types/payment'

interface MockCheckoutInput {
  email: string
  provider: CheckoutPaymentProvider
  total: number
  currency?: string
}

interface MockExpressInput {
  provider: CheckoutPaymentProvider
  email: string
  amount: number
  currency: string
}

interface MockStatusInput {
  provider: CheckoutPaymentProvider
  paymentId: string
  orderNumber?: string
}

function mockId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}`
}

export function buildMockCheckoutCreateResponse(input: MockCheckoutInput): { ok: true, order: CheckoutOrderDraft } {
  return {
    ok: true,
    order: {
      orderNumber: mockId('MOCK'),
      securityCode: mockId('SEC'),
      email: input.email,
      paymentProvider: input.provider,
      total: input.total,
      currency: input.currency ?? 'USD',
      mock: true,
    },
  }
}

export function buildMockExpressPaymentResponse(input: MockExpressInput): PaymentSession {
  const paymentId = input.provider === 'paypal' ? mockId('PAYPAL') : mockId('PI')
  return {
    provider: input.provider,
    mode: 'express',
    paymentId,
    orderCode: mockId('SEC'),
    redirectUrl: input.provider === 'paypal' ? `/payment/success?provider=paypal&paymentId=${paymentId}` : '',
    clientSecret: input.provider === 'stripe' ? 'mock_stripe_client_secret' : '',
    status: 'created',
    mock: true,
  }
}

export function buildMockPaymentStatusResponse(input: MockStatusInput): PaymentStatusResult {
  return {
    provider: input.provider,
    paymentId: input.paymentId,
    status: 'succeeded',
    orderNumber: input.orderNumber ?? mockId('MOCK'),
    email: '',
    currency: 'USD',
    mock: true,
  }
}
