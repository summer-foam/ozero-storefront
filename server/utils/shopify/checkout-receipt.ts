import { createHmac, timingSafeEqual } from 'node:crypto'
import { deleteCookie, getCookie, setCookie, setResponseHeader, type H3Event } from 'h3'
import { GuestOrderError, lookupGuestOrder, parseGuestOrderInput } from '~~/server/utils/shopify/guest-order'
import type { ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import type { CheckoutReceiptResponse, VerifiedOrderReceipt, VerifiedShippingSummary } from '~~/types/checkout-kit'

export const CHECKOUT_RECEIPT_COOKIE = 'ozero_checkout_receipt'
export const CHECKOUT_RECEIPT_TTL_MS = 30 * 60 * 1000
export const CHECKOUT_RECEIPT_RETRY_MS = 2_000

export interface CheckoutReceiptTokenPayload {
  orderId: string
  orderNumber: string
  email: string
  exp: number
}

const SHIPPING_SUMMARY_QUERY = `query CheckoutReceiptShipping($id: ID!) {
  order(id: $id) {
    id
    shippingAddress {
      city
      provinceCode
      countryCodeV2
    }
  }
}`

function signRaw(encodedPayload: string, secret: string): string {
  return createHmac('sha256', `ozero-checkout-receipt-v1:${secret}`)
    .update(encodedPayload)
    .digest('base64url')
}

export function resolveReceiptSigningSecret(config: {
  security?: { rateLimitKey?: string }
  customerSessionSecret?: string
  accountOrdersSecret?: string
}): string {
  const candidates = [
    config.security?.rateLimitKey,
    config.customerSessionSecret,
    config.accountOrdersSecret,
  ]
  for (const candidate of candidates) {
    const value = String(candidate ?? '').trim()
    if (value.length >= 16) return value
  }
  return ''
}

export function createSignedReceiptCookieValue(
  payload: CheckoutReceiptTokenPayload,
  secret: string,
): string {
  if (!secret) throw new Error('Receipt signing secret is not configured')
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = signRaw(encoded, secret)
  return `${encoded}.${signature}`
}

export function verifySignedReceiptCookieValue(
  cookieValue: string | undefined,
  secret: string,
  now = Date.now(),
): CheckoutReceiptTokenPayload | null {
  if (!cookieValue || !secret) return null
  const parts = cookieValue.split('.')
  if (parts.length !== 2) return null
  const [encoded, signature] = parts
  if (!encoded || !signature) return null

  const expected = signRaw(encoded, secret)
  const sigBuf = Buffer.from(signature, 'utf8')
  const expBuf = Buffer.from(expected, 'utf8')
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<CheckoutReceiptTokenPayload>
    if (
      typeof parsed.orderId !== 'string'
      || !/^gid:\/\/shopify\/Order\/\d{1,20}$/.test(parsed.orderId)
      || typeof parsed.email !== 'string'
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed.email)
      || typeof parsed.exp !== 'number'
      || !Number.isFinite(parsed.exp)
      || parsed.exp <= now
    ) {
      return null
    }
    return {
      orderId: parsed.orderId,
      orderNumber: typeof parsed.orderNumber === 'string' ? parsed.orderNumber.slice(0, 64) : '',
      email: parsed.email.trim().toLowerCase(),
      exp: parsed.exp,
    }
  }
  catch {
    return null
  }
}

export function isSecureSiteUrl(siteUrl: string): boolean {
  try {
    return new URL(siteUrl).protocol === 'https:'
  }
  catch {
    return false
  }
}

export function setReceiptResponseHeaders(event: H3Event) {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  setResponseHeader(event, 'Vary', 'Cookie')
}

export function writeReceiptCookie(
  event: H3Event,
  payload: Omit<CheckoutReceiptTokenPayload, 'exp'>,
  secret: string,
  siteUrl: string,
  now = Date.now(),
) {
  if (!secret) return
  const token = createSignedReceiptCookieValue({ ...payload, exp: now + CHECKOUT_RECEIPT_TTL_MS }, secret)
  setCookie(event, CHECKOUT_RECEIPT_COOKIE, token, {
    httpOnly: true,
    secure: isSecureSiteUrl(siteUrl),
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(CHECKOUT_RECEIPT_TTL_MS / 1000),
  })
}

export function readReceiptCookie(
  event: H3Event,
  secret: string,
  now = Date.now(),
): CheckoutReceiptTokenPayload | null {
  return verifySignedReceiptCookieValue(getCookie(event, CHECKOUT_RECEIPT_COOKIE), secret, now)
}

export function clearReceiptCookie(event: H3Event, siteUrl: string) {
  deleteCookie(event, CHECKOUT_RECEIPT_COOKIE, {
    httpOnly: true,
    secure: isSecureSiteUrl(siteUrl),
    sameSite: 'lax',
    path: '/',
  })
}

export function parseCheckoutReceiptVerifyInput(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new GuestOrderError(400)
  }
  const raw = body as Record<string, unknown>
  if (typeof raw.orderId !== 'string' || !/^gid:\/\/shopify\/Order\/\d{1,20}$/.test(raw.orderId)) {
    throw new GuestOrderError(400)
  }
  return parseGuestOrderInput({
    orderId: raw.orderId,
    orderNumber: typeof raw.orderNumber === 'string' ? raw.orderNumber : '',
    email: raw.email,
  })
}

async function fetchRedactedShippingSummary(
  orderId: string,
  admin: ShopifyAdminClient,
): Promise<VerifiedShippingSummary | undefined> {
  try {
    const result = await admin.request<{
      order?: {
        id?: string | null
        shippingAddress?: {
          city?: string | null
          provinceCode?: string | null
          countryCodeV2?: string | null
        } | null
      } | null
    }>(SHIPPING_SUMMARY_QUERY, { id: orderId })
    const addr = result.order?.shippingAddress
    if (!addr) return undefined
    const city = typeof addr.city === 'string' ? addr.city.trim() : ''
    const provinceCode = typeof addr.provinceCode === 'string' ? addr.provinceCode.trim() : ''
    const countryCode = typeof addr.countryCodeV2 === 'string' ? addr.countryCodeV2.trim().toUpperCase() : ''
    if (!city && !provinceCode && !countryCode) return undefined
    return {
      ...(city ? { city } : {}),
      ...(provinceCode ? { provinceCode } : {}),
      ...(countryCode ? { countryCode } : {}),
    }
  }
  catch {
    return undefined
  }
}

export async function verifyCheckoutReceiptOrder(
  input: { orderId: string; orderNumber: string; email: string },
  admin: ShopifyAdminClient,
  now = Date.now(),
  options: { allowPendingOnNotFound?: boolean } = {},
): Promise<CheckoutReceiptResponse> {
  try {
    const order = await lookupGuestOrder(input, admin, now)
    const shippingSummary = await fetchRedactedShippingSummary(input.orderId, admin)
    const receipt: VerifiedOrderReceipt = {
      verified: true,
      verifiedAt: new Date(now).toISOString(),
      order,
      ...(shippingSummary ? { shippingSummary } : {}),
    }
    return { status: 'verified', receipt }
  }
  catch (error) {
    if (error instanceof GuestOrderError && error.statusCode === 404 && options.allowPendingOnNotFound) {
      return {
        status: 'pending',
        receipt: null,
        retryAfterMs: CHECKOUT_RECEIPT_RETRY_MS,
      }
    }
    throw error
  }
}
