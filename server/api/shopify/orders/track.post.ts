import { defineEventHandler, getHeader, send, setResponseHeader, setResponseStatus } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { createShopifyAdminClient, type ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { GuestOrderError, lookupGuestOrder, parseGuestOrderInput } from '~~/server/utils/shopify/guest-order'
import { createGuestOrderRateLimiter, readGuestOrderBody, validateGuestOrderRequest, verifyGuestOrderCaptcha } from '~~/server/utils/shopify/guest-order-guard'

const limits = createGuestOrderRateLimiter()
let signature = ''
let client: ShopifyAdminClient | undefined

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  try {
    const config = useRuntimeConfig(event)
    // Never trust arbitrary X-Forwarded-For. Shared proxies should enforce additional ingress limits.
    const ip = event.node.req.socket.remoteAddress || 'unknown'
    if (!limits.ip(ip)) throw new GuestOrderError(429)
    validateGuestOrderRequest(getHeader(event, 'content-type'), getHeader(event, 'sec-fetch-site'), getHeader(event, 'origin'), String(config.public.siteUrl))
    const input = parseGuestOrderInput(await readGuestOrderBody(event.node.req, getHeader(event, 'content-length')))
    if (!limits.email(input.email)) throw new GuestOrderError(429)
    // Vendor seam: register a private verifier here when a CAPTCHA supplier is selected.
    await verifyGuestOrderCaptcha(String(config.guestOrderCaptchaProvider ?? 'none'), input.captchaToken, { ip })
    const next = JSON.stringify([config.shopify.storeDomain, config.shopify.adminApiVersion, config.shopify.adminApiToken, config.shopify.adminClientId, config.shopify.adminClientSecret])
    if (!client || next !== signature) {
      try { client = createShopifyAdminClient(config.shopify); signature = next } catch { throw new GuestOrderError(503) }
    }
    return await lookupGuestOrder(input, client)
  } catch (error) {
    const statusCode = error instanceof GuestOrderError ? error.statusCode : 502
    if (statusCode === 429) setResponseHeader(event, 'Retry-After', 900)
    // No upstream errors, submitted credentials, or order-existence hints leave this boundary.
    const statusMessage = 'Order lookup unavailable. Check your details or try again later.'
    // Nitro's global error renderer overwrites Cache-Control for thrown 404s.
    // Send our sanitized JSON directly so every lookup failure remains no-store.
    setResponseStatus(event, statusCode, statusMessage)
    return send(event, JSON.stringify({ error: true, statusCode, statusMessage, message: statusMessage }), 'application/json')
  }
})
