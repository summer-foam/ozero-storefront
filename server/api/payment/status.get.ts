import { buildMockPaymentStatusResponse } from '~~/server/utils/checkout-payment-contracts'

export default defineEventHandler((event) => {
  const query = getQuery(event)
  const config = useRuntimeConfig()
  const provider = query.provider === 'paypal' ? 'paypal' : 'stripe'

  // TODO(backend): route Stripe paymentIntentId to
  // /api/stripePay/GetPaymentStatus and PayPal ids to CompletePayment.
  return buildMockPaymentStatusResponse({
    provider,
    paymentId: String(query.paymentId ?? ''),
    orderNumber: query.orderNumber ? String(query.orderNumber) : undefined,
    mock: Boolean(config.public.useMock),
  })
})
