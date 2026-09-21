import { createEvent } from 'h3'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { customerStorage, getCustomerSession, withCustomerLock, assertCustomerOrigin, CUSTOMER_COOKIE, setCustomerCookie, requireBoundCustomerSession, requireWishlistSession } from '~~/server/utils/shopify/customer-session'
import type { CustomerServerSession } from '~~/services/shopify/customer'

const client = vi.hoisted(() => ({ refresh: vi.fn(), identity: vi.fn() }))
const revocation = vi.hoisted(() => ({ isCustomerSessionRevoked: vi.fn().mockResolvedValue(false) }))
vi.mock('~~/server/utils/account-email/revocation', () => revocation)
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => globalThis.useRuntimeConfig() }))
vi.mock('~~/services/shopify/customer', () => ({ createCustomerClient: () => client }))
let directory: string
function event(cookie = '', origin = 'https://shop.test') {
  const headers = new Map()
  return createEvent({ headers: { cookie, origin } } as Parameters<typeof createEvent>[0], {
    getHeader: (name: string) => headers.get(name),
    setHeader: (name: string, value: unknown) => { headers.set(name, value) },
    removeHeader: (name: string) => { headers.delete(name) },
  } as Parameters<typeof createEvent>[1])
}
const session = (): CustomerServerSession => ({ sessionKey: 'session-binding', accessToken: 'access-private', refreshToken: 'refresh-private', idToken: 'id-private', tokenExpiresAt: 0, expiresAt: Date.now() + 60000, user: { id: 'gid://shopify/Customer/1', email: 'buyer@example.test' } })

describe('persistent private customer sessions', () => {
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'ozero-session-test-'))
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { siteUrl: 'https://shop.test' }, shopify: {}, customerSessionSecret: 's'.repeat(48), customerSessionDir: directory }))
    vi.resetAllMocks()
    revocation.isCustomerSessionRevoked.mockResolvedValue(false)
    client.identity.mockResolvedValue(session().user)
  })
  afterEach(async () => { vi.unstubAllGlobals(); await rm(directory, { recursive: true, force: true }) })
  it('persists encrypted records and exposes only an HttpOnly secure opaque cookie', async () => {
    const store = customerStorage()
    const id = await store.write(session())
    const disk = await readFile(join(directory, (await readdir(directory))[0]!), 'utf8')
    expect(disk).not.toContain('private')
    expect(await customerStorage().read(id)).toEqual(expect.objectContaining({ refreshToken: 'refresh-private' }))
    const request = event()
    setCustomerCookie(request, CUSTOMER_COOKIE, id, 600)
    const cookie = String(request.node.res.getHeader('set-cookie'))
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('Secure')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).not.toContain('private')
  })
  it('rotates a refresh token once for concurrent requests', async () => {
    const original = session()
    const id = await customerStorage().write(original)
    client.refresh.mockResolvedValue({ ...original, refreshToken: 'rotated', tokenExpiresAt: Date.now() + 120000 })
    const results = await Promise.all([getCustomerSession(event(`${CUSTOMER_COOKIE}=${id}`)), getCustomerSession(event(`${CUSTOMER_COOKIE}=${id}`))])
    expect(results.map(value => value?.refreshToken)).toEqual(['rotated', 'rotated'])
    expect(client.refresh).toHaveBeenCalledTimes(1)
  })
  it('serializes logout after an in-flight refresh so it cannot revive a deleted session', async () => {
    const original = session()
    const storage = customerStorage()
    const id = await storage.write(original)
    client.refresh.mockResolvedValue({ ...original, tokenExpiresAt: Date.now() + 120000 })
    await Promise.all([getCustomerSession(event(`${CUSTOMER_COOKIE}=${id}`)), withCustomerLock(id, () => storage.remove(id))])
    expect(await storage.read(id)).toBeNull()
  })
  it('rejects cookie-authenticated writes from another origin', () => {
    expect(() => assertCustomerOrigin(event('', 'https://evil.test'))).toThrow()
    expect(() => assertCustomerOrigin(event('', 'null'))).toThrow()
    expect(() => assertCustomerOrigin(event('', ''))).toThrow()
    expect(() => assertCustomerOrigin(event())).not.toThrow()
  })
  it('rejects a revoked customer session before refreshing its Shopify token', async () => {
    const id = await customerStorage().write(session())
    revocation.isCustomerSessionRevoked.mockResolvedValue(true)
    client.refresh.mockResolvedValue({ ...session(), tokenExpiresAt: Date.now() + 120000 })
    expect(await getCustomerSession(event(`${CUSTOMER_COOKIE}=${id}`))).toBeNull()
    expect(client.refresh).not.toHaveBeenCalled()
    expect(await customerStorage().read(id)).toBeNull()
  })
  it('invalidates an unexpired session when Shopify changes its email externally', async () => {
    const id = await customerStorage().write({ ...session(), tokenExpiresAt: Date.now() + 120000 })
    client.identity.mockResolvedValue({ ...session().user, email: 'new@example.test' })
    expect(await getCustomerSession(event(`${CUSTOMER_COOKIE}=${id}`))).toBeNull()
    expect(await customerStorage().read(id)).toBeNull()
    expect(client.refresh).not.toHaveBeenCalled()
  })
  it('invalidates sessions if the current Shopify customer ID differs', async () => {
    const id = await customerStorage().write({ ...session(), tokenExpiresAt: Date.now() + 120000 })
    client.identity.mockResolvedValue({ ...session().user, id: 'gid://shopify/Customer/2' })
    expect(await getCustomerSession(event(`${CUSTOMER_COOKIE}=${id}`))).toBeNull()
  })
  it('preserves rotated credentials and reports an identity outage without logging out', async () => {
    const original = session()
    const id = await customerStorage().write(original)
    client.refresh.mockResolvedValue({ ...original, refreshToken: 'rotated', tokenExpiresAt: Date.now() + 120000 })
    client.identity.mockRejectedValue(new Error('Identity unavailable'))
    await expect(getCustomerSession(event(`${CUSTOMER_COOKIE}=${id}`))).rejects.toThrow('Identity unavailable')
    expect(await customerStorage().read(id)).toMatchObject({ refreshToken: 'rotated' })
  })
  it('removes stored session and cookie when Shopify rejects the access token', async () => {
    const id = await customerStorage().write({ ...session(), tokenExpiresAt: Date.now() + 120000 })
    const request = event(`${CUSTOMER_COOKIE}=${id}`)
    client.identity.mockRejectedValue(new CustomerAuthError(401, 'Expired'))
    expect(await getCustomerSession(request)).toBeNull()
    expect(await customerStorage().read(id)).toBeNull()
    expect(String(request.node.res.getHeader('set-cookie'))).toContain('Max-Age=0')
  })
  it('preserves the session and cookie during a Shopify 502', async () => {
    const original = { ...session(), tokenExpiresAt: Date.now() + 120000 }
    const id = await customerStorage().write(original)
    const request = event(`${CUSTOMER_COOKIE}=${id}`)
    client.identity.mockRejectedValue(new CustomerAuthError(502, 'Unavailable'))
    await expect(getCustomerSession(request)).rejects.toMatchObject({ statusCode: 502 })
    expect(await customerStorage().read(id)).toEqual(original)
    expect(request.node.res.getHeader('set-cookie')).toBeUndefined()
  })
  it('keeps a session for a normalized equivalent email address', async () => {
    const original = { ...session(), tokenExpiresAt: Date.now() + 120000 }
    const id = await customerStorage().write(original)
    client.identity.mockResolvedValue({ ...original.user, email: ' BUYER@EXAMPLE.TEST ' })
    expect(await getCustomerSession(event(`${CUSTOMER_COOKIE}=${id}`))).toEqual(original)
  })
  it('requires the current client binding for cookie-authenticated account requests', async () => {
    const id = await customerStorage().write({ ...session(), tokenExpiresAt: Date.now() + 120000 })
    const request = event(`${CUSTOMER_COOKIE}=${id}`)
    await expect(requireBoundCustomerSession(request)).rejects.toMatchObject({ statusCode: 409 })
    request.node.req.headers['x-ozero-session'] = 'old-account-binding'
    await expect(requireBoundCustomerSession(request)).rejects.toMatchObject({ statusCode: 409 })
    request.node.req.headers['x-ozero-session'] = 'session-binding'
    await expect(requireBoundCustomerSession(request)).resolves.toMatchObject({ sessionKey: 'session-binding' })
    await expect(requireWishlistSession(request)).resolves.toMatchObject({ sessionKey: 'session-binding' })
  })
  it.each([undefined, 604800])('issues a secure cookie with persistence %s', maxAge => {
    const request = event()
    setCustomerCookie(request, CUSTOMER_COOKIE, 'opaque-id', maxAge)
    const cookie = String(request.node.res.getHeader('set-cookie'))
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('Secure')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Path=/')
    if (maxAge === undefined) {
      expect(cookie).not.toMatch(/Max-Age|Expires/i)
    } else {
      expect(cookie).toContain('Max-Age=604800')
    }
  })

})
