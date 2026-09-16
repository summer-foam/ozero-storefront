import { defineEventHandler, getCookie } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { authorizationUrl, createAuthTransaction, parseSignInInput } from '~~/server/utils/shopify/customer-auth'
import { createCustomerClient } from '~~/services/shopify/customer'
import { customerConfig, customerStorage, privateCustomerResponse, setCustomerCookie, TRANSACTION_COOKIE, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { createSecurityRateLimiter, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'

const FIFTEEN_MINUTES = 15 * 60_000
let limiter: SecurityRateLimiter | undefined

function loginLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
}

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  const runtime = useRuntimeConfig(event)
  const security = runtime.security as { rateLimitKey?: string, trustedClientIpHeader?: string } | undefined
  let input: ReturnType<typeof parseSignInInput> | undefined
  return guardPublicMutation(event, {
    allowedOrigin: String(runtime.public.siteUrl ?? ''),
    maxBytes: 4_096,
    trustedHeader: String(security?.trustedClientIpHeader ?? '') as TrustedClientIpHeader,
    limiter: () => loginLimiter(String(security?.rateLimitKey ?? '')),
    ipLimits: clientIp => [{ scope: 'public:login:ip:30:15m', identifier: clientIp, limit: 30, windowMs: FIFTEEN_MINUTES }],
    businessLimits: (body) => {
      try { input = parseSignInInput(body) } catch (error) { customerRouteError(error) }
      return [{
        scope: 'public:login:email:10:15m',
        identifier: input!.email.trim().toLowerCase(),
        limit: 10,
        windowMs: FIFTEEN_MINUTES,
      }]
    },
  }, async () => {
    privateCustomerResponse(event)
    try {
      const config = customerConfig()
      const client = createCustomerClient(config)
      const endpoints = await client.discovery()
      const tx = createAuthTransaction(input!.redirect)
      const storage = customerStorage()
      await storage.remove(getCookie(event, TRANSACTION_COOKIE))
      const id = await storage.write(tx)
      setCustomerCookie(event, TRANSACTION_COOKIE, id, 600)
      // The email is only a hint. Identity still comes from Shopify's verified callback.
      return { url: authorizationUrl(endpoints.authorization_endpoint, config.customerAccountClientId, client.callback, tx, input!.email) }
    } catch (error) { customerRouteError(error) }
  })
})
