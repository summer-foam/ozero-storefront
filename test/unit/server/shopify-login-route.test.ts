import { createEvent, readRawBody } from 'h3'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import login from '~~/server/api/shopify/auth/login.post'
import { customerStorage } from '~~/server/utils/shopify/customer-session'
import type { AuthTransaction } from '~~/server/utils/shopify/customer-auth'

const discovery = vi.hoisted(() => vi.fn())
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => globalThis.useRuntimeConfig() }))
vi.mock('h3', async (original) => ({ ...await original<typeof import('h3')>(), readRawBody: vi.fn() }))
vi.mock('~~/services/shopify/customer', () => ({ createCustomerClient: () => ({ discovery, callback: 'https://shop.test/api/shopify/auth/callback' }) }))

function event(origin = 'https://shop.test') {
  const headers = new Map()
  return createEvent({ headers: { origin } } as Parameters<typeof createEvent>[0], {
    getHeader: (name: string) => headers.get(name),
    setHeader: (name: string, value: unknown) => headers.set(name, value),
  } as unknown as Parameters<typeof createEvent>[1])
}
let directory: string
beforeEach(async () => {
  vi.resetAllMocks()
  directory = await mkdtemp(join(tmpdir(), 'ozero-login-test-'))
  vi.stubGlobal('useRuntimeConfig', () => ({ public: { siteUrl: 'https://shop.test' }, shopify: { customerAccountClientId: 'client' }, customerSessionSecret: 's'.repeat(48), customerSessionDir: directory }))
  discovery.mockResolvedValue({ authorization_endpoint: 'https://shopify.com/authentication/1/oauth/authorize' })
})
afterEach(async () => {
  vi.unstubAllGlobals()
  await rm(directory, { recursive: true, force: true })
})

describe('email-first Shopify login route', () => {
  it('returns the hinted authorization URL and stores a private transaction for the return path', async () => {
    vi.mocked(readRawBody).mockResolvedValue(JSON.stringify({ email: ' Buyer+saved@example.com ', redirect: '/ja/product/gloves' }))
    const request = event()
    const response = await login(request)
    const url = new URL(response.url)
    expect(url.searchParams.get('login_hint')).toBe('Buyer+saved@example.com')
    expect(url.searchParams.get('redirect_uri')).toBe('https://shop.test/api/shopify/auth/callback')
    const cookie = String(request.node.res.getHeader('set-cookie'))
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('Secure')
    const id = cookie.match(/__Host-ozero_oauth=([^;]+)/)![1]
    const tx = await customerStorage().read<AuthTransaction>(id)
    expect(tx?.returnTo).toBe('/ja/product/gloves')
    expect(tx?.state).toBe(url.searchParams.get('state'))
    expect(tx).not.toHaveProperty('email')
    expect(Object.keys(response)).toEqual(['url'])
    expect(request.node.res.getHeader('Cache-Control')).toBe('private, no-store')
  })
  it('rejects a cross-origin request before starting an authorization transaction', async () => {
    await expect(login(event('https://evil.test'))).rejects.toMatchObject({ statusCode: 403 })
    expect(discovery).not.toHaveBeenCalled()
    expect(readRawBody).not.toHaveBeenCalled()
  })
  it.each(['{', '{}', JSON.stringify({ email: 'bad' }), 'x'.repeat(4097)])('rejects malformed input without contacting Shopify', async (body) => {
    vi.mocked(readRawBody).mockResolvedValue(body)
    await expect(login(event())).rejects.toMatchObject({ statusCode: 400 })
    expect(discovery).not.toHaveBeenCalled()
  })
  it('sanitizes upstream failures so the same form can retry', async () => {
    vi.mocked(readRawBody).mockResolvedValue(JSON.stringify({ email: 'buyer@example.com' }))
    discovery.mockRejectedValue(new Error('private upstream detail'))
    await expect(login(event())).rejects.toMatchObject({ statusCode: 502, statusMessage: 'Your account is temporarily unavailable. Please retry.' })
  })
})
