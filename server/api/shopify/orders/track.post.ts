import { enrichOrderShipments } from '~~/server/utils/seventeen-track/runtime'
import { defineEventHandler, getResponseHeader, isError, send, setResponseHeader, setResponseStatus } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { createShopifyAdminClient, type ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { GuestOrderError, lookupGuestOrder, parseGuestOrderInput } from '~~/server/utils/shopify/guest-order'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { createSecurityRateLimiter, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'
import type { GuestOrderLookupInput } from '~~/types/guest-order'
import { TurnstileError, verifyTurnstile } from '~~/server/utils/security/turnstile'

const FIFTEEN_MINUTES = 15 * 60_000
const ONE_MINUTE = 60_000
let limiter: SecurityRateLimiter | undefined
let signature = ''
let client: ShopifyAdminClient | undefined

function guestOrderLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  const config = useRuntimeConfig(event)
  const security = config.security as { rateLimitKey?: string, trustedClientIpHeader?: string } | undefined
  const captchaProvider = String(config.guestOrderCaptchaProvider ?? 'none')
  let input: GuestOrderLookupInput | undefined
  let captchaToken: unknown
  try {
    return await guardPublicMutation(event, {
      allowedOrigin: String(config.public.siteUrl ?? ''),
      maxBytes: 4_096,
      trustedHeader: String(security?.trustedClientIpHeader ?? '') as TrustedClientIpHeader,
      limiter: () => guestOrderLimiter(String(security?.rateLimitKey ?? '')),
      ipLimits: clientIp => [
        { scope: 'public:guest-order:ip:10:15m', identifier: clientIp, limit: 10, windowMs: FIFTEEN_MINUTES },
        { scope: 'public:guest-order:global:120:1m', identifier: 'all', limit: 120, windowMs: ONE_MINUTE },
      ],
      businessLimits: (body) => {
        captchaToken = body && typeof body === 'object' && !Array.isArray(body)
          ? (body as Record<string, unknown>).captchaToken
          : undefined
        const lookup = captchaProvider === 'turnstile' && body && typeof body === 'object' && !Array.isArray(body)
          ? { ...body, captchaToken: undefined }
          : body
        input = parseGuestOrderInput(lookup)
        return [{ scope: 'public:guest-order:email:5:15m', identifier: input.email, limit: 5, windowMs: FIFTEEN_MINUTES }]
      },
    }, async ({ clientIp }) => {
      try {
        await verifyTurnstile({
          provider: captchaProvider,
          token: captchaToken,
          secret: String(config.turnstileManagedSecret ?? ''),
          hostnames: String(config.turnstileHostnames ?? ''),
          action: 'guest_order_lookup',
          remoteIp: clientIp,
        })
      }
      catch (error) {
        if (error instanceof TurnstileError) throw new GuestOrderError(error.statusCode)
        throw error
      }
      const next = JSON.stringify([config.shopify.storeDomain, config.shopify.adminApiVersion, config.shopify.adminApiToken, config.shopify.adminClientId, config.shopify.adminClientSecret])
      if (!client || next !== signature) {
        try { client = createShopifyAdminClient(config.shopify); signature = next } catch { throw new GuestOrderError(503) }
      }
      const order = await lookupGuestOrder(input, client, Date.now(), config.seventeenTrack?.apiKey?.trim() ? async (summary, context) => {
        await enrichOrderShipments(summary.shipments, config.seventeenTrack, undefined, context)
      } : undefined)
      return order
    })
  } catch (error) {
    const statusCode = error instanceof GuestOrderError ? error.statusCode : isError(error) ? error.statusCode : 502
    if (statusCode === 429 && !getResponseHeader(event, 'Retry-After')) setResponseHeader(event, 'Retry-After', 900)
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    // No upstream errors, submitted credentials, or order-existence hints leave this boundary.
    const statusMessage = 'Order lookup unavailable. Check your details or try again later.'
    // Nitro's global error renderer overwrites Cache-Control for thrown 404s.
    // Send our sanitized JSON directly so every lookup failure remains no-store.
    setResponseStatus(event, statusCode, statusMessage)
    return send(event, JSON.stringify({ error: true, statusCode, statusMessage, message: statusMessage }), 'application/json')
  }
})
