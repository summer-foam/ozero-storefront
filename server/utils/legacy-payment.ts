import { createError, setResponseHeader, type H3Event } from 'h3'

export function rejectLegacyPayment(event: H3Event): never {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  throw createError({
    statusCode: 410,
    statusMessage: 'Legacy payment endpoints are retired. Use Shopify checkout.',
    data: { code: 'LEGACY_PAYMENT_DISABLED' },
  })
}
