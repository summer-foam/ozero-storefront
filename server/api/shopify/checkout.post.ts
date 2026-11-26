import { createError, defineEventHandler, getHeader, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { prepareHostedCheckout } from '~~/server/utils/shopify/checkout'
import { parseShopifyCartRequest, ShopifyCartInputError } from '~~/server/utils/shopify/cart'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import { ShopifyCheckoutError } from '~~/services/shopify/checkout'
import { getCustomerSession } from '~~/server/utils/shopify/customer-session'
import { withShopifyCartLock } from '~~/server/utils/shopify/cart-lock'
import { ShopifyCartMutationError } from '~~/services/shopify/cart'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { shopifyBuyerIp } from '~~/server/utils/shopify/buyer-ip'
import { extractShopifyAttributionHeaders } from '~~/server/utils/shopify/attribution-headers'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { STATIC_USD_COUNTRY_CODES } from '~~/config/storefront-markets'
import { resolveAllowedUsdCountriesForRequest } from '~~/server/utils/shopify/markets'
import { createSecurityRateLimiter, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'
import type { ShopifyCartRequest } from '~~/server/utils/shopify/cart'

const FIFTEEN_MINUTES = 15 * 60_000
let limiter: SecurityRateLimiter | undefined

function checkoutLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
}

function sessionBinding(value: string | undefined): string {
  if (value === 'guest' || (typeof value === 'string' && /^[A-Za-z0-9_-]{32}$/.test(value))) return value
  throw createError({ statusCode: 409, statusMessage: 'Your account changed. Please retry checkout.' })
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  setResponseHeader(event, 'Vary', 'Cookie')
  const runtime = useRuntimeConfig()
  const security = runtime.security as { rateLimitKey?: string, trustedClientIpHeader?: string } | undefined
  let request: ShopifyCartRequest | undefined
  let rawSource: Record<string, unknown> = {}
  let expectedBinding = ''
  return guardPublicMutation(event, {
    allowedOrigin: String(runtime.public.siteUrl ?? ''),
    maxBytes: 8_192,
    trustedHeader: String(security?.trustedClientIpHeader ?? '') as TrustedClientIpHeader,
    limiter: () => checkoutLimiter(String(security?.rateLimitKey ?? '')),
    ipLimits: clientIp => [{ scope: 'commerce:checkout:ip:20:15m', identifier: clientIp, limit: 20, windowMs: FIFTEEN_MINUTES }],
    businessLimits: (body) => {
      try {
        rawSource = body && typeof body === 'object' ? body as Record<string, unknown> : {}
        const candidate = typeof rawSource.country === 'string' ? rawSource.country.trim().toUpperCase() : ''
        const syntactic = /^[A-Z]{2}$/.test(candidate) ? [candidate, ...STATIC_USD_COUNTRY_CODES] : undefined
        request = parseShopifyCartRequest(
          { operation: 'get', cartId: rawSource.cartId, country: rawSource.country, language: rawSource.language },
          syntactic ? { allowedCountries: syntactic } : {},
        )
        if (!request.cartId) throw new ShopifyCartInputError('cartId is required.')
      } catch (error) {
        if (error instanceof ShopifyCartInputError) throw createError({ statusCode: 400, statusMessage: 'Invalid Shopify cart.' })
        throw error
      }
      expectedBinding = sessionBinding(getHeader(event, 'x-ozero-session'))
      return [
        { scope: 'commerce:checkout:cart:8:15m', identifier: request.cartId, limit: 8, windowMs: FIFTEEN_MINUTES },
        { scope: 'commerce:checkout:session:8:15m', identifier: expectedBinding, limit: 8, windowMs: FIFTEEN_MINUTES },
      ]
    },
  }, async () => {
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    try {
      const config = runtime.shopify
      const allowedCountries = await resolveAllowedUsdCountriesForRequest(config, rawSource.country)
      const validated = parseShopifyCartRequest(
        { operation: 'get', cartId: rawSource.cartId, country: rawSource.country, language: rawSource.language },
        allowedCountries ? { allowedCountries } : {},
      )
      const cartId = validated.cartId!
      // Shared with every cart request; process-local, not a multi-instance lock.
      return await withShopifyCartLock(cartId, async () => {
        // Re-read AFTER waiting: a queued request may have been logged out.
        const session = await getCustomerSession(event)
        const binding = session?.sessionKey ?? 'guest'
        if (expectedBinding !== binding) {
          throw new CustomerAuthError(409, 'Your account changed. Please retry checkout.')
        }
        const buyerIp = shopifyBuyerIp(event, config.buyerIpHeader)
        const attributionHeaders = extractShopifyAttributionHeaders(event)
        const result = await prepareHostedCheckout(cartId, config,
          createConfiguredStorefrontGraphqlClient(config, undefined, buyerIp, attributionHeaders), session?.accessToken ?? null,
          { country: validated.country!, language: validated.language! },
          allowedCountries ? { allowedCountries } : {})
        // Logout/callback can revoke this cookie while Shopify is responding.
        const current = await getCustomerSession(event)
        if ((current?.sessionKey ?? 'guest') !== binding) {
          throw new CustomerAuthError(409, 'Your account changed. Please retry checkout.')
        }
        return result
      })
    } catch (error) {
      if (error instanceof CustomerAuthError) throw createError({ statusCode: error.statusCode, statusMessage: error.statusCode === 409 ? 'Your account changed. Please retry checkout.' : 'Unable to verify your checkout session. Please retry.' })
      if (error instanceof ShopifyCartInputError) throw createError({ statusCode: 400, statusMessage: 'Invalid Shopify cart.' })
      if (error instanceof ShopifyConfigurationError) throw createError({ statusCode: 503, statusMessage: 'Shopify checkout is not configured.' })
      if (error instanceof ShopifyCheckoutError) throw createError({ statusCode: 422, statusMessage: 'Shopify checkout is unavailable. Please review your cart.' })
      if (error instanceof ShopifyCartMutationError) throw createError({ statusCode: 422, statusMessage: 'Shopify rejected the cart change.', data: { userErrors: error.userErrors, warnings: error.warnings } })
      throw createError({ statusCode: 502, statusMessage: 'Shopify checkout is temporarily unavailable. Please retry.' })
    }
  })
})
