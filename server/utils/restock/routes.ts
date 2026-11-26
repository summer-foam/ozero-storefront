import { defineEventHandler, getHeader, type H3Event } from 'h3'
import { findEnabledStorefrontMarket, resolveStorefrontContext } from '~~/config/storefront-markets'
import { assertCustomerOrigin, customerRouteError, privateCustomerResponse, requireBoundCustomerSession } from '../shopify/customer-session'
import { CustomerAuthError } from '../shopify/customer-auth'
import type { RestockService } from './contracts'
import type { RestockSubscribeInput } from '~~/types/restock'

export async function readRestockRaw(event: H3Event, maxBytes: number): Promise<Buffer> {
  const stream = event.node.req
  if (Number(getHeader(event, 'content-length')) > maxBytes) { stream.resume(); throw new CustomerAuthError(413, 'Request is too large.') }
  const chunks: Buffer[] = []; let size = 0
  for await (const value of stream.iterator({ destroyOnReturn: false })) {
    const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value)
    size += chunk.length
    if (size > maxBytes) { stream.resume(); throw new CustomerAuthError(413, 'Request is too large.') }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
async function body(event: H3Event): Promise<Record<string, unknown>> {
  if (getHeader(event, 'content-type')?.split(';')[0]?.trim() !== 'application/json') throw new CustomerAuthError(415, 'JSON is required.')
  const raw = await readRestockRaw(event, 4096)
  try {
    const input = JSON.parse(raw.toString('utf8'))
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error()
    return input
  } catch { throw new CustomerAuthError(400, 'Invalid reminder request.') }
}
function parseSubscription(input: Record<string, unknown>): RestockSubscribeInput {
  const market = findEnabledStorefrontMarket(typeof input.locale === 'string' ? input.locale : '')
  if (Object.keys(input).some(key => !['variantId', 'locale', 'country'].includes(key)) || !market
    || typeof input.variantId !== 'string' || !/^gid:\/\/shopify\/ProductVariant\/[1-9]\d{0,24}$/.test(input.variantId)) {
    throw new CustomerAuthError(400, 'Invalid reminder selection.')
  }
  try {
    const resolved = resolveStorefrontContext({ country: input.country, language: market.locale })
    return { variantId: input.variantId, locale: resolved.locale, country: resolved.countryCode }
  }
  catch {
    throw new CustomerAuthError(400, 'Invalid reminder selection.')
  }
}
export function createRestockHandlers(runtime: () => { service: RestockService; enabled: boolean }) {
  const attempts = new Map<string, { count: number; until: number }>()
  function limit(customerId: string) {
    const now = Date.now()
    for (const [id, entry] of attempts) if (entry.until <= now) attempts.delete(id)
    const entry = attempts.get(customerId)
    if (entry && entry.count >= 30 || !entry && attempts.size >= 10_000) throw new CustomerAuthError(429, 'Please wait before changing reminders again.')
    if (entry) entry.count++
    else attempts.set(customerId, { count: 1, until: now + 15 * 60_000 })
  }
  function active() {
    const result = runtime()
    if (!result.enabled) throw new CustomerAuthError(503, 'Reminders are temporarily unavailable.')
    return result.service
  }
  return {
    list: defineEventHandler(async event => {
      privateCustomerResponse(event)
      try {
        const session = await requireBoundCustomerSession(event)
        return { subscriptions: await active().list(session.user.id) }
      } catch (error) { return customerRouteError(error) }
    }),
    subscribe: defineEventHandler(async event => {
      privateCustomerResponse(event)
      try {
        assertCustomerOrigin(event)
        const session = await requireBoundCustomerSession(event)
        const input = parseSubscription(await body(event))
        limit(session.user.id)
        return { subscription: await active().subscribe(session.user.id, input) }
      } catch (error) { return customerRouteError(error) }
    }),
    cancel: defineEventHandler(async event => {
      privateCustomerResponse(event)
      try {
        assertCustomerOrigin(event)
        const session = await requireBoundCustomerSession(event)
        const input = await body(event)
        if (Object.keys(input).length !== 1 || typeof input.id !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(input.id)) throw new CustomerAuthError(400, 'Invalid reminder.')
        limit(session.user.id)
        await active().cancel(session.user.id, input.id)
        return { ok: true }
      } catch (error) { return customerRouteError(error) }
    }),
  }
}
