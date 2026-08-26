import { buildMockCheckoutCreateResponse } from '~~/server/utils/checkout-payment-contracts'

export default defineEventHandler(async (event) => {
  const body = await readBody<Record<string, unknown>>(event)
  const config = useRuntimeConfig()

  // TODO(backend): call /api/order/Cart_SettleAccounts after auth token
  // injection and live payment environment are available.
  return buildMockCheckoutCreateResponse({
    email: String(body?.email ?? ''),
    provider: body?.provider === 'paypal' ? 'paypal' : 'stripe',
    total: Number(body?.total ?? 0),
    currency: String(body?.currency ?? 'USD'),
    mock: Boolean(config.public.useMock),
  })
})
