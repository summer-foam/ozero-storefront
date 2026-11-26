import { defineEventHandler, getResponseHeader, isError, send, setResponseHeader, setResponseStatus } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { createShopifyAdminClient, type ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { GuestOrderError } from '~~/server/utils/shopify/guest-order'
import {
  parseCheckoutReceiptVerifyInput,
  resolveReceiptSigningSecret,
  setReceiptResponseHeaders,
  verifyCheckoutReceiptOrder,
  writeReceiptCookie,
} from '~~/server/utils/shopify/checkout-receipt'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { createSecurityRateLimiter, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'
import type { GuestOrderLookupInput } from '~~/types/guest-order'

const FIFTEEN_MINUTES = 15 * 60_000
let limiter: SecurityRateLimiter | undefined
let clientSignature = ''
let adminClient: ShopifyAdminClient | undefined

function receiptLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
}

export default defineEventHandler(async (event) => {
  setReceiptResponseHeaders(event)
  const config = useRuntimeConfig(event)
  const security = config.security as { rateLimitKey?: string; trustedClientIpHeader?: string } | undefined
  const siteUrl = String(config.public.siteUrl ?? '')
  let input: (GuestOrderLookupInput & { orderId: string }) | undefined

  try {
    return await guardPublicMutation(event, {
      allowedOrigin: siteUrl,
      maxBytes: 4_096,
      trustedHeader: String(security?.trustedClientIpHeader ?? '') as TrustedClientIpHeader,
      limiter: () => receiptLimiter(String(security?.rateLimitKey ?? '')),
      ipLimits: clientIp => [
        { scope: 'commerce:checkout-receipt:ip:20:15m', identifier: clientIp, limit: 20, windowMs: FIFTEEN_MINUTES },
      ],
      businessLimits: (body) => {
        const parsed = parseCheckoutReceiptVerifyInput(body)
        input = { ...parsed, orderId: parsed.orderId! }
        return [
          { scope: 'commerce:checkout-receipt:order:15:15m', identifier: input.orderId, limit: 15, windowMs: FIFTEEN_MINUTES },
          { scope: 'commerce:checkout-receipt:email:15:15m', identifier: input.email, limit: 15, windowMs: FIFTEEN_MINUTES },
        ]
      },
    }, async () => {
      const nextSignature = JSON.stringify([
        config.shopify.storeDomain,
        config.shopify.adminApiVersion,
        config.shopify.adminApiToken,
        config.shopify.adminClientId,
        config.shopify.adminClientSecret,
      ])
      if (!adminClient || nextSignature !== clientSignature) {
        try {
          adminClient = createShopifyAdminClient(config.shopify)
          clientSignature = nextSignature
        }
        catch {
          throw new GuestOrderError(503)
        }
      }

      const now = Date.now()
      const response = await verifyCheckoutReceiptOrder(
        { orderId: input!.orderId, orderNumber: input!.orderNumber, email: input!.email },
        adminClient,
        now,
        { allowPendingOnNotFound: true },
      )

      if (response.status === 'verified' && response.receipt) {
        const secret = resolveReceiptSigningSecret({
          security,
          customerSessionSecret: String(config.customerSessionSecret ?? ''),
          accountOrdersSecret: String(config.accountOrdersSecret ?? ''),
        })
        writeReceiptCookie(
          event,
          {
            orderId: input!.orderId,
            orderNumber: response.receipt.order.number,
            email: input!.email,
          },
          secret,
          siteUrl,
          now,
        )
      }

      return response
    })
  }
  catch (error) {
    const statusCode = error instanceof GuestOrderError ? error.statusCode : isError(error) ? error.statusCode : 502
    if (statusCode === 429 && !getResponseHeader(event, 'Retry-After')) setResponseHeader(event, 'Retry-After', 900)
    setReceiptResponseHeaders(event)
    const statusMessage = 'Order receipt verification is currently unavailable.'
    setResponseStatus(event, statusCode, statusMessage)
    return send(event, JSON.stringify({ error: true, statusCode, statusMessage, message: statusMessage }), 'application/json')
  }
})
