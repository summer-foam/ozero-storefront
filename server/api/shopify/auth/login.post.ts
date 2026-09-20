import { createError, defineEventHandler, getCookie, isError } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { authorizationUrl, createAuthTransaction, CustomerAuthError, parseSignInInput } from '~~/server/utils/shopify/customer-auth'
import { createCustomerClient } from '~~/services/shopify/customer'
import { customerConfig, customerStorage, privateCustomerResponse, setCustomerCookie, TRANSACTION_COOKIE, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { createSecurityRateLimiter, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'
import { TurnstileError, verifyTurnstile } from '~~/server/utils/security/turnstile'

const FIFTEEN_MINUTES = 15 * 60_000
let limiter: SecurityRateLimiter | undefined

function loginLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
}

function loginRouteError(error: unknown): never {
  if (error instanceof CustomerAuthError) customerRouteError(error)
  if (!isError(error)) customerRouteError(error)
  if (error.statusCode === 502) throw error
  const statusMessage = error.statusCode === 403
    ? 'Invalid request origin.'
    : [400, 413, 415].includes(error.statusCode)
      ? 'Invalid sign-in request.'
      : error.statusCode === 429
        ? 'Too many sign-in attempts. Please try again later.'
        : 'Your account is temporarily unavailable. Please retry.'
  throw createError({ statusCode: error.statusCode, statusMessage, message: statusMessage })
}

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  const runtime = useRuntimeConfig(event)
  const security = runtime.security as { rateLimitKey?: string, trustedClientIpHeader?: string } | undefined
  let input: ReturnType<typeof parseSignInInput> | undefined
  try {
    return await guardPublicMutation(event, {
      allowedOrigin: String(runtime.public.siteUrl ?? ''),
      maxBytes: 4_096,
      trustedHeader: String(security?.trustedClientIpHeader ?? '') as TrustedClientIpHeader,
      limiter: () => loginLimiter(String(security?.rateLimitKey ?? '')),
      ipLimits: clientIp => [{ scope: 'public:login:ip:30:15m', identifier: clientIp, limit: 30, windowMs: FIFTEEN_MINUTES }],
      businessLimits: (body) => {
        input = parseSignInInput(body)
        return [{
          scope: 'public:login:email:10:15m',
          identifier: input.email.trim().toLowerCase(),
          limit: 10,
          windowMs: FIFTEEN_MINUTES,
        }]
      },
    }, async ({ body, clientIp }) => {
      privateCustomerResponse(event)
      const captchaToken = body && typeof body === 'object' && !Array.isArray(body)
        ? (body as Record<string, unknown>).captchaToken
        : undefined
      try {
        await verifyTurnstile({
          provider: String(runtime.loginCaptchaProvider ?? 'none'),
          token: captchaToken,
          secret: String(runtime.turnstileInvisibleSecret ?? ''),
          hostnames: String(runtime.turnstileHostnames ?? ''),
          action: 'login',
          remoteIp: clientIp,
        })
      }
      catch (error) {
        if (error instanceof TurnstileError) throw createError({ statusCode: error.statusCode })
        throw error
      }
      const config = customerConfig()
      const client = createCustomerClient(config)
      const endpoints = await client.discovery()
      const tx = createAuthTransaction(input!.redirect, input!.rememberMe)
      const storage = customerStorage()
      await storage.remove(getCookie(event, TRANSACTION_COOKIE))
      const id = await storage.write(tx)
      setCustomerCookie(event, TRANSACTION_COOKIE, id, 600)
      // The email is only a hint. Identity still comes from Shopify's verified callback.
      return { url: authorizationUrl(endpoints.authorization_endpoint, config.customerAccountClientId, client.callback, tx, input!.email) }
    })
  } catch (error) { loginRouteError(error) }
})
