import { createError, defineEventHandler, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { STATIC_USD_COUNTRY_CODES } from '~~/config/storefront-markets'
import { resolveAllowedUsdCountriesForRequest } from '~~/server/utils/shopify/markets'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { resolveServerShippingPolicy } from '~~/server/utils/shopify/effective-shipping-policy'
import { createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import { parseShippingQuoteRequest, quoteShopifyShipping } from '~~/services/shopify/shipping'
import { unavailableShipping } from '~~/services/adapters/shopify-shipping.adapter'
import { ShopifyCartInputError } from '~~/server/utils/shopify/cart'
import { ShopifyCartContextError } from '~~/server/utils/shopify/cart-context'
import { ShopifyCartMutationError } from '~~/services/shopify/cart'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { createSecurityRateLimiter, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'
import type { ShippingQuoteRequest } from '~~/types/shipping'

const FIFTEEN_MINUTES = 15 * 60_000
let limiter: SecurityRateLimiter | undefined

function shippingLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
}

export default defineEventHandler(async (event) => {
  const runtime = useRuntimeConfig()
  const security = runtime.security as { rateLimitKey?: string, trustedClientIpHeader?: string } | undefined
  let request: ShippingQuoteRequest | undefined
  let rawBody: unknown
  return guardPublicMutation(event, {
    allowedOrigin: String(runtime.public.siteUrl ?? ''),
    maxBytes: 65_536,
    trustedHeader: String(security?.trustedClientIpHeader ?? '') as TrustedClientIpHeader,
    limiter: () => shippingLimiter(String(security?.rateLimitKey ?? '')),
    ipLimits: clientIp => [{ scope: 'commerce:shipping:ip:20:15m', identifier: clientIp, limit: 20, windowMs: FIFTEEN_MINUTES }],
    businessLimits: (body) => {
      rawBody = body
      try {
        const candidate = body && typeof body === 'object' && typeof (body as { country?: unknown }).country === 'string'
          ? (body as { country: string }).country.trim().toUpperCase()
          : ''
        const syntactic = /^[A-Z]{2}$/.test(candidate) ? [candidate, ...STATIC_USD_COUNTRY_CODES] : undefined
        request = parseShippingQuoteRequest(body, syntactic ? { allowedCountries: syntactic } : {})
      }
      catch (error) {
        if (error instanceof ShopifyCartInputError) throw createError({ statusCode: 400, statusMessage: 'Invalid shipping quotation request.' })
        throw error
      }
      return [{ scope: 'commerce:shipping:cart:12:15m', identifier: request.cartId, limit: 12, windowMs: FIFTEEN_MINUTES }]
    },
  }, async () => {
    setResponseHeader(event, 'cache-control', 'private, no-store')
    try {
      const config = runtime.shopify as ShopifyRuntimeConfig | undefined
      const resolvedShopify = config?.storeDomain !== undefined ? config : readShopifyRuntimeConfig(process.env)
      const allowedCountries = await resolveAllowedUsdCountriesForRequest(resolvedShopify, request?.country)
      const validated = parseShippingQuoteRequest(rawBody, allowedCountries ? { allowedCountries } : {})
      const policy = await resolveServerShippingPolicy(runtime.public as Record<string, unknown>, resolvedShopify, validated.country)
      if (policy.mode !== 'dynamic') return { cart: null, estimate: unavailableShipping('disabled') }
      const client = createConfiguredStorefrontGraphqlClient(resolvedShopify)
      return await quoteShopifyShipping(validated, client, policy.includeCarrierRates, allowedCountries ? { allowedCountries } : {})
    } catch (error) {
      // Shopify/fetch errors can contain addresses and cart secrets: never forward them.
      if (error instanceof ShopifyCartInputError) throw createError({ statusCode: 400, statusMessage: 'Invalid shipping quotation request.' })
      if (error instanceof ShopifyCartContextError || error instanceof ShopifyCartMutationError) throw createError({ statusCode: 409, statusMessage: 'Your cart changed. Please refresh your cart.', data: { code: 'CART_MARKET_CHANGED' } })
      throw createError({ statusCode: 502, statusMessage: 'Shipping quotation is temporarily unavailable.' })
    }
  })
})
