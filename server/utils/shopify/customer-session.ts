import { randomBytes, createHash } from 'node:crypto'
import { useRuntimeConfig } from 'nitropack/runtime'
import { normalizeShopifyDomain } from '~~/config/shopify-runtime'
import { createStorage } from 'unstorage'
import fsDriver from 'unstorage/drivers/fs'
import { getCookie, setCookie, deleteCookie, getHeader, setResponseHeader, createError, type H3Event } from 'h3'
import { CustomerAuthError, encryptSession, decryptSession } from './customer-auth'
import { createCustomerClient, type CustomerServerSession } from '~~/services/shopify/customer'
import { isCustomerSessionRevoked } from '~~/server/utils/account-email/revocation'

export const CUSTOMER_COOKIE = '__Host-ozero_customer'
export const TRANSACTION_COOKIE = '__Host-ozero_oauth'
export const LOGOUT_LOCALE_COOKIE = '__Host-ozero_logout_locale'
const cookieOptions = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' }

export function customerConfig() {
  const runtime = useRuntimeConfig()
  const shopify = runtime.shopify
  let origin: URL
  try { origin = new URL(String(runtime.public.siteUrl)) } catch { throw new CustomerAuthError(503, 'Set a public HTTPS site URL for sign-in.') }
  if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/') throw new CustomerAuthError(503, 'Set a public HTTPS site URL for sign-in.')
  return { ...shopify, storeDomain: normalizeShopifyDomain(String(shopify.storeDomain ?? '')), siteOrigin: origin.origin, sessionSecret: String(runtime.customerSessionSecret), sessionDir: String(runtime.customerSessionDir) }
}

const storages = new Map<string, ReturnType<typeof createStorage>>()
export function customerStorage() {
  const config = customerConfig()
  if (config.sessionSecret.length < 32 || !config.sessionDir) throw new CustomerAuthError(503, 'Customer sessions are not configured.')
  let storage = storages.get(config.sessionDir)
  if (!storage) { storage = createStorage({ driver: fsDriver({ base: config.sessionDir }) }); storages.set(config.sessionDir, storage) }
  const key = (id: string) => createHash('sha256').update(id).digest('hex')
  return {
    async read<T extends { expiresAt: number }>(id: string | undefined): Promise<T | null> {
      if (!id || !/^[A-Za-z0-9_-]{43}$/.test(id)) return null
      const raw = await storage!.getItem<string>(key(id))
      if (!raw) return null
      const result = decryptSession<T>(raw, config.sessionSecret)
      if (!result) await storage!.removeItem(key(id))
      return result
    },
    async write<T extends { expiresAt: number }>(data: T, id = randomBytes(32).toString('base64url')) {
      await storage!.setItem(key(id), encryptSession(data, config.sessionSecret))
      return id
    },
    async remove(id: string | undefined) { if (id && /^[A-Za-z0-9_-]{43}$/.test(id)) await storage!.removeItem(key(id)) },
  }
}

// One Node worker per session directory. Serializes refresh rotation, callback consumption and logout.
const pending = new Map<string, Promise<unknown>>()
export async function withCustomerLock<T>(id: string, work: () => Promise<T>): Promise<T> {
  const previous = pending.get(id) ?? Promise.resolve()
  const next = previous.catch(() => {}).then(work)
  pending.set(id, next)
  try { return await next } finally { if (pending.get(id) === next) pending.delete(id) }
}

export function privateCustomerResponse(event: H3Event) {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Vary', 'Cookie')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
}

export function assertCustomerOrigin(event: H3Event) {
  if (getHeader(event, 'origin') !== customerConfig().siteOrigin) throw new CustomerAuthError(403, 'Invalid request origin.')
}

export function setCustomerCookie(event: H3Event, name: string, id: string, maxAge?: number) { setCookie(event, name, id, { ...cookieOptions, ...(maxAge === undefined ? {} : { maxAge }) }) }
export function clearCustomerCookie(event: H3Event, name: string) { deleteCookie(event, name, cookieOptions) }

export async function getCustomerSession(event: H3Event): Promise<CustomerServerSession | null> {
  const id = getCookie(event, CUSTOMER_COOKIE)
  if (!id) return null
  return withCustomerLock(id, async () => {
    const storage = customerStorage()
    let session = await storage.read<CustomerServerSession>(id)
    if (!session) { clearCustomerCookie(event, CUSTOMER_COOKIE); return null }
    if (await isCustomerSessionRevoked(session)) {
      await storage.remove(id); clearCustomerCookie(event, CUSTOMER_COOKIE); return null
    }
    if (session.tokenExpiresAt <= Date.now() + 60_000) {
      try {
        session = await createCustomerClient(customerConfig()).refresh(session)
        await storage.write(session, id)
      } catch (error) {
        if (error instanceof CustomerAuthError && error.statusCode === 401) {
          await storage.remove(id); clearCustomerCookie(event, CUSTOMER_COOKIE); return null
        }
        throw error
      }
    }
    // Native Shopify profile edits happen outside our historical OTP journal.
    // Check even unexpired tokens, so every tab and bound API sees the new identity.
    try {
      const current = await createCustomerClient(customerConfig()).identity(session.accessToken)
      if (current.id !== session.user.id || current.email.trim().toLowerCase() !== session.user.email.trim().toLowerCase()) {
        await storage.remove(id); clearCustomerCookie(event, CUSTOMER_COOKIE); return null
      }
    } catch (error) {
      if (error instanceof CustomerAuthError && error.statusCode === 401) {
        await storage.remove(id); clearCustomerCookie(event, CUSTOMER_COOKIE); return null
      }
      // Keep a rotated refresh token persisted if identity lookup is temporarily unavailable.
      throw error
    }
    return session
  })
}

export async function requireCustomerSession(event: H3Event) {
  const session = await getCustomerSession(event)
  if (!session) throw new CustomerAuthError(401, 'Please sign in again.')
  return session
}

export async function requireBoundCustomerSession(event: H3Event) {
  const session = await requireCustomerSession(event)
  if (getHeader(event, 'x-ozero-session') !== session.sessionKey) throw new CustomerAuthError(409, 'Your account changed. Reload this page.')
  return session
}

export async function requireWishlistSession(event: H3Event) {
  return requireBoundCustomerSession(event)
}

export function customerRouteError(error: unknown): never {
  if (error instanceof CustomerAuthError) throw createError({ statusCode: error.statusCode, statusMessage: error.message })
  // Fetch and GraphQL errors can contain credentials. Never forward or log them.
  throw createError({ statusCode: 502, statusMessage: 'Your account is temporarily unavailable. Please retry.' })
}
