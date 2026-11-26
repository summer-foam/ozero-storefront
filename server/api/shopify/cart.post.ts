import { createError, defineEventHandler, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import {
  ShopifyConfigurationError,
  ShopifyGraphqlError,
  createConfiguredStorefrontGraphqlClient,
} from '~~/services/shopify/storefront.client'
import { ShopifyCartMutationError } from '~~/services/shopify/cart'
import { runShopifyCartRequest, ShopifyCartContextError } from '~~/server/utils/shopify/cart-context'
import {
  parseShopifyCartRequest,
  ShopifyCartInputError,
  type ShopifyCartRequest,
} from '~~/server/utils/shopify/cart'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { extractShopifyAttributionHeaders } from '~~/server/utils/shopify/attribution-headers'
import { STATIC_USD_COUNTRY_CODES } from '~~/config/storefront-markets'
import { resolveAllowedUsdCountriesForRequest } from '~~/server/utils/shopify/markets'
import { createSecurityRateLimiter, type RateLimitRequest, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'

const FIFTEEN_MINUTES = 15 * 60_000
const ONE_MINUTE = 60_000
let limiter: SecurityRateLimiter | undefined

function cartLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 50_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 50_000, hmacKey: rateLimitKey })
}

function cartLimits(request: ShopifyCartRequest, clientIp: string): RateLimitRequest[] {
  if (request.operation === 'create') {
    return [{ scope: 'commerce:cart:create:ip:20:15m', identifier: clientIp, limit: 20, windowMs: FIFTEEN_MINUTES }]
  }
  if (request.operation === 'get') {
    return [
      { scope: 'commerce:cart:read:ip:120:1m', identifier: clientIp, limit: 120, windowMs: ONE_MINUTE },
      { scope: 'commerce:cart:read:cart:240:15m', identifier: request.cartId!, limit: 240, windowMs: FIFTEEN_MINUTES },
    ]
  }
  return [
    { scope: 'commerce:cart:write:ip:60:1m', identifier: clientIp, limit: 60, windowMs: ONE_MINUTE },
    { scope: 'commerce:cart:write:cart:60:15m', identifier: request.cartId!, limit: 60, windowMs: FIFTEEN_MINUTES },
  ]
}

function runtimeShopifyConfig(): ShopifyRuntimeConfig {
  const runtime = useRuntimeConfig()
  const shopify = runtime.shopify as Partial<ShopifyRuntimeConfig> | undefined
  return shopify?.storeDomain !== undefined
    ? {
        storeDomain: String(shopify.storeDomain ?? ''),
        storefrontPrivateToken: String(shopify.storefrontPrivateToken ?? ''),
        storefrontApiVersion: String(shopify.storefrontApiVersion ?? ''),
        defaultCurrency: String(shopify.defaultCurrency ?? ''),
        customerAccountClientId: String(shopify.customerAccountClientId ?? ''),
        customerAccountClientSecret: String(shopify.customerAccountClientSecret ?? ''),
        adminApiToken: String(shopify.adminApiToken ?? ''),
      }
    : readShopifyRuntimeConfig(process.env)
}

function syntacticCountriesForLimits(body: unknown): string[] | undefined {
  if (!body || typeof body !== 'object') return undefined
  const source = body as { country?: unknown; buyerIdentity?: { countryCode?: unknown } }
  const candidate = source.country !== undefined ? source.country : source.buyerIdentity?.countryCode
  if (typeof candidate !== 'string') return undefined
  const upper = candidate.trim().toUpperCase()
  return /^[A-Z]{2}$/.test(upper) ? [upper, ...STATIC_USD_COUNTRY_CODES] : undefined
}

export default defineEventHandler(async (event) => {
  const runtime = useRuntimeConfig()
  const security = runtime.security as { rateLimitKey?: string, trustedClientIpHeader?: string } | undefined
  let request: ShopifyCartRequest | undefined
  let rawBody: unknown
  return guardPublicMutation(event, {
    allowedOrigin: String(runtime.public.siteUrl ?? ''),
    maxBytes: 262_144,
    trustedHeader: String(security?.trustedClientIpHeader ?? '') as TrustedClientIpHeader,
    limiter: () => cartLimiter(String(security?.rateLimitKey ?? '')),
    ipLimits: clientIp => [{
      scope: 'commerce:cart:path:ip:120:1m',
      identifier: clientIp,
      limit: 120,
      windowMs: ONE_MINUTE,
    }],
    businessLimits: (body, clientIp) => {
      rawBody = body
      try {
        const syntactic = syntacticCountriesForLimits(body)
        request = parseShopifyCartRequest(body, syntactic ? { allowedCountries: syntactic } : {})
      }
      catch (error) {
        if (error instanceof ShopifyCartInputError) throw createError({ statusCode: 400, statusMessage: error.message })
        throw error
      }
      return cartLimits(request, clientIp)
    },
  }, async () => {
    setResponseHeader(event, 'cache-control', 'private, no-store')
    try {
      const config = runtimeShopifyConfig()
      const allowedCountries = await resolveAllowedUsdCountriesForRequest(config, request?.country)
      const validated = parseShopifyCartRequest(rawBody, allowedCountries ? { allowedCountries } : {})
      const attributionHeaders = extractShopifyAttributionHeaders(event)
      const client = createConfiguredStorefrontGraphqlClient(config, undefined, undefined, attributionHeaders)
      return await runShopifyCartRequest(validated, client, allowedCountries ? { allowedCountries } : {})
    }
    catch (error) {
      if (error instanceof ShopifyCartInputError) {
        throw createError({ statusCode: 400, statusMessage: error.message })
      }
      if (error instanceof ShopifyCartMutationError) {
        throw createError({ statusCode: 422, statusMessage: 'Shopify rejected the cart change.', data: { userErrors: error.userErrors, warnings: error.warnings } })
      }
      if (error instanceof ShopifyCartContextError) {
        throw createError({ statusCode: 409, statusMessage: error.message, data: { code: 'CART_MARKET_CHANGED' } })
      }
      if (error instanceof ShopifyConfigurationError) {
        throw createError({ statusCode: 503, statusMessage: 'Shopify cart is not configured' })
      }
      if (error instanceof ShopifyGraphqlError) {
        throw createError({ statusCode: 502, statusMessage: 'Shopify cart is temporarily unavailable' })
      }
      throw createError({ statusCode: 502, statusMessage: 'Shopify cart is temporarily unavailable' })
    }
  })
})
