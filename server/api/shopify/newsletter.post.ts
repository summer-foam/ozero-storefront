import { createError, defineEventHandler, isError } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { createShopifyAdminClient, NewsletterConfigurationError, type ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { NewsletterInputError, parseNewsletterInput, subscribeShopifyNewsletter } from '~~/server/utils/shopify/newsletter'
import { readShopifyNewsletterPromotionEnabled } from '~~/server/utils/shopify/newsletter-promotion'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { createSecurityRateLimiter, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'
import { TurnstileError, verifyTurnstile } from '~~/server/utils/security/turnstile'

const FIFTEEN_MINUTES = 15 * 60_000
let limiter: SecurityRateLimiter | undefined
let cachedConfig = ''
let cachedClient: ShopifyAdminClient | undefined

function newsletterLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
}

function newsletterRouteError(error: unknown): never {
  if (error instanceof NewsletterInputError) throw createError({ statusCode: 400, statusMessage: error.message, message: error.message })
  if (error instanceof NewsletterConfigurationError) throw createError({ statusCode: 503, statusMessage: error.message, message: error.message })
  if (isError(error)) {
    const statusMessage = error.statusCode === 400
      ? 'A valid email and marketing consent are required.'
      : error.statusCode === 403
        ? 'Cross-site requests are not allowed.'
        : error.statusCode === 413
          ? 'Subscription request is too large.'
          : error.statusCode === 415
            ? 'JSON is required.'
            : error.statusCode === 429
              ? 'Please try again later.'
              : error.statusCode === 503
                ? 'Shopify newsletter is not configured'
                : 'Shopify newsletter is temporarily unavailable'
    const statusCode = [400, 403, 413, 415, 429, 503].includes(error.statusCode) ? error.statusCode : 502
    throw createError({ statusCode, statusMessage, message: statusMessage })
  }
  throw createError({ statusCode: 502, statusMessage: 'Shopify newsletter is temporarily unavailable', message: 'Shopify newsletter is temporarily unavailable' })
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
    }, async ({ body, clientIp }) => {
      const captchaToken = body && typeof body === 'object' && !Array.isArray(body)
        ? (body as Record<string, unknown>).captchaToken
        : undefined
      try {
        await verifyTurnstile({
          provider: String(runtime.newsletterCaptchaProvider ?? 'none'),
          token: captchaToken,
          secret: String(runtime.turnstileInvisibleSecret ?? ''),
          hostnames: String(runtime.turnstileHostnames ?? ''),
          action: 'newsletter',
          remoteIp: clientIp,
        })
      }
      catch (error) {
        if (error instanceof TurnstileError) throw createError({ statusCode: error.statusCode })
        throw error
      }
      const config = runtime.shopify as ShopifyRuntimeConfig
      const signature = JSON.stringify([config.storeDomain, config.adminApiVersion, config.adminApiToken, config.adminClientId, config.adminClientSecret])
      if (!cachedClient || signature !== cachedConfig) {
        cachedClient = createShopifyAdminClient(config)
        cachedConfig = signature
      }
      const promotionEnabled = await readShopifyNewsletterPromotionEnabled(config)
      return await subscribeShopifyNewsletter(body, cachedClient, promotionEnabled)
    })
  } catch (error) {
    newsletterRouteError(error)
  }
})
