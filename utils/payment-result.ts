import type { CheckoutPaymentProvider } from '~~/types/checkout'

export type PaymentStatusKind = 'success' | 'pending' | 'failed' | 'unknown'

export interface ParsedPaymentResultQuery {
  orderNumber: string
  provider: CheckoutPaymentProvider
  paymentId: string
  email: string
  mock: boolean
}

export interface PaymentFailureReason {
  title: string
  description: string
  recoverable: boolean
}

export interface PaymentSuccessPathInput {
  orderNumber: string
  paymentProvider?: CheckoutPaymentProvider | null
  mock?: boolean
}

function firstValue(value: unknown): string {
  if (Array.isArray(value)) return firstValue(value[0])
  return String(value ?? '').trim()
}

function normalizeCode(value: unknown): string {
  return firstValue(value).toLowerCase().replace(/[\s-]+/g, '_')
}

export function parsePaymentResultQuery(query: Record<string, unknown>): ParsedPaymentResultQuery {
  const provider = firstValue(query.provider).toLowerCase() === 'paypal' ? 'paypal' : 'stripe'
  const mockValue = firstValue(query.mock).toLowerCase()

  return {
    orderNumber: firstValue(query.order ?? query.orderNumber ?? query.orderNum),
    provider,
    paymentId: firstValue(query.paymentId ?? query.payment_intent ?? query.paypalId ?? query.token),
    email: firstValue(query.email),
    mock: mockValue === 'true' || mockValue === '1',
  }
}

export function classifyPaymentStatus(status: unknown): PaymentStatusKind {
  const value = normalizeCode(status)
  if (['succeeded', 'completed', 'paid', 'payment_received'].includes(value)) return 'success'
  if (['processing', 'requires_capture', 'created', 'approved', 'pending'].includes(value)) return 'pending'
  if (['failed', 'canceled', 'cancelled', 'requires_payment_method', 'declined'].includes(value)) return 'failed'
  return 'unknown'
}

export function getPaymentFailureReason(reason: unknown): PaymentFailureReason {
  const code = normalizeCode(reason)

  if (['instrument_declined', 'card_declined', 'declined'].includes(code)) {
    return {
      title: 'Payment method was declined',
      description: 'Your bank or payment provider did not approve this payment method. Try another card or payment option.',
      recoverable: true,
    }
  }

  if (['insufficient_funds', 'not_enough_funds'].includes(code)) {
    return {
      title: 'Insufficient funds',
      description: 'The selected payment method does not have enough available funds. Use another method or contact your provider.',
      recoverable: true,
    }
  }

  if (['authentication_required', 'authentication_failed', 'requires_action', 'order_not_approved'].includes(code)) {
    return {
      title: 'Authentication was not completed',
      description: 'The payment needs approval from your bank or PayPal account. Return to checkout and complete the authentication step.',
      recoverable: true,
    }
  }

  if (['canceled', 'cancelled', 'user_canceled', 'user_cancelled'].includes(code)) {
    return {
      title: 'Payment was cancelled',
      description: 'The payment window was closed or cancelled before the order could be confirmed.',
      recoverable: true,
    }
  }

  if (['processing', 'pending', 'order_completion_in_progress'].includes(code)) {
    return {
      title: 'Payment is still processing',
      description: 'The payment provider has not returned a final result yet. Check your order again shortly before retrying.',
      recoverable: false,
    }
  }

  return {
    title: 'Payment could not be confirmed',
    description: 'We could not confirm the payment result. You can return to checkout and try again, or contact customer care with your order number.',
    recoverable: true,
  }
}

export function getPaymentFailureReasonFromQuery(query: Record<string, unknown>): PaymentFailureReason {
  return getPaymentFailureReason(
    query.reason ?? query.error ?? query.error_code ?? query.message ?? query.redirect_status ?? query.status,
  )
}

export function buildPaymentSuccessPath(order: PaymentSuccessPathInput): string {
  const query = new URLSearchParams()
  query.set('order', order.orderNumber)
  if (order.paymentProvider) query.set('provider', order.paymentProvider)
  if (order.mock) query.set('mock', 'true')
  return `/payment/success?${query.toString()}`
}
