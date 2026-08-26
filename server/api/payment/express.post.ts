import { buildMockExpressPaymentResponse } from '~~/server/utils/checkout-payment-contracts'

export default defineEventHandler(async (event) => {
  const body = await readBody<Record<string, unknown>>(event)
  const config = useRuntimeConfig()
  const provider = body?.provider === 'paypal' ? 'paypal' : 'stripe'

  // TODO(backend): call /api/PayPal/CreatePayPalCheckout or
  // /api/stripePay/getStripeClientSecret after auth and gateway keys are ready.
  return buildMockExpressPaymentResponse({
    provider,
    email: String(body?.email ?? ''),
    amount: Number(body?.amount ?? 0),
    currency: String(body?.currency ?? 'USD'),
    mock: Boolean(config.public.useMock),
  })
})
