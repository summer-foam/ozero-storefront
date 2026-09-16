import { createError, defineEventHandler, isError } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { createShopifyAdminClient, NewsletterConfigurationError, type ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { NewsletterInputError, parseNewsletterInput, subscribeShopifyNewsletter } from '~~/server/utils/shopify/newsletter'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { createSecurityRateLimiter, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'

const FIFTEEN_MINUTES = 15 * 60_000
let limiter: SecurityRateLimiter | undefined
let cachedConfig = ''
let cachedClient: ShopifyAdminClient | undefined

function newsletterLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
}

export default defineEventHandler(async (event) => {
  const runtime = useRuntimeConfig(event)
  const security = runtime.security as { rateLimitKey?: string, trustedClientIpHeader?: string } | undefined
  try {
    return await guardPublicMutation(event, {
      allowedOrigin: String(runtime.public.siteUrl ?? ''),
      maxBytes: 2_048,
      trustedHeader: String(security?.trustedClientIpHeader ?? '') as TrustedClientIpHeader,
      limiter: () => newsletterLimiter(String(security?.rateLimitKey ?? '')),
      ipLimits: clientIp => [{ scope: 'public:newsletter:ip:20:15m', identifier: clientIp, limit: 20, windowMs: FIFTEEN_MINUTES }],
      businessLimits: (body) => [{
        scope: 'public:newsletter:email:10:15m',
        identifier: parseNewsletterInput(body),
        limit: 10,
        windowMs: FIFTEEN_MINUTES,
      }],
    }, async ({ body }) => {
      const config = runtime.shopify as ShopifyRuntimeConfig
      const signature = JSON.stringify([config.storeDomain, config.adminApiVersion, config.adminApiToken, config.adminClientId, config.adminClientSecret])
      if (!cachedClient || signature !== cachedConfig) {
        cachedClient = createShopifyAdminClient(config)
        cachedConfig = signature
      }
      return await subscribeShopifyNewsletter(body, cachedClient)
    })
  } catch (error) {
    if (isError(error)) throw error
    if (error instanceof NewsletterInputError) throw createError({ statusCode: 400, statusMessage: error.message })
    if (error instanceof NewsletterConfigurationError) throw createError({ statusCode: 503, statusMessage: error.message })
    throw createError({ statusCode: 502, statusMessage: 'Shopify newsletter is temporarily unavailable' })
  }
})
