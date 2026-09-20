import { Readable } from 'node:stream'
import { createEvent } from 'h3'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import login from '~~/server/api/shopify/auth/login.post'
import { customerStorage } from '~~/server/utils/shopify/customer-session'
import type { AuthTransaction } from '~~/server/utils/shopify/customer-auth'
import { server } from '../../msw/server'
import { TURNSTILE_SITEVERIFY_URL } from '../../../server/utils/security/turnstile'

const { discovery, runtime } = vi.hoisted(() => ({
  discovery: vi.fn(),
  runtime: {
    public: { siteUrl: 'https://shop.test' },
    security: { rateLimitKey: 'test-only-private-hmac-key', trustedClientIpHeader: '' },
    loginCaptchaProvider: 'none',
    turnstileInvisibleSecret: '',
    turnstileHostnames: 'shop.test',
    shopify: { customerAccountClientId: 'client' },
    customerSessionSecret: 's'.repeat(48),
    customerSessionDir: '',
  },
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => runtime }))
vi.mock('~~/services/shopify/customer', () => ({ createCustomerClient: () => ({ discovery, callback: 'https://shop.test/api/shopify/auth/callback' }) }))

function event(
  body: string | Record<string, unknown> = { email: 'buyer@example.com' },
  origin = 'https://shop.test',
  extra: Record<string, string> = {},
  remoteAddress = '203.0.113.8',
  includeContentLength = true,
) {
  const responseHeaders = new Map<string, unknown>()
  const serialized = typeof body === 'string' ? body : JSON.stringify(body)
  const request = Readable.from([serialized]) as Readable & { body: Buffer, method: string, headers: Record<string, string>, socket: { remoteAddress: string } }
  request.body = Buffer.from(serialized)
  request.method = 'POST'
  request.headers = {
    'content-type': 'application/json',
    ...(includeContentLength ? { 'content-length': String(Buffer.byteLength(serialized)) } : {}),
    origin,
    'sec-fetch-site': 'same-origin',
    ...extra,
  }
  request.socket = { remoteAddress }
  const requestEvent = createEvent(request as never, {
    getHeader: (name: string) => responseHeaders.get(name.toLowerCase()),
    setHeader: (name: string, value: unknown) => responseHeaders.set(name.toLowerCase(), value),
  } as unknown as Parameters<typeof createEvent>[1])
  return { event: requestEvent, responseHeaders }
}

let directory: string
beforeEach(async () => {
  vi.clearAllMocks()
  directory = await mkdtemp(join(tmpdir(), 'ozero-login-test-'))
  runtime.public.siteUrl = 'https://shop.test'
  runtime.security.rateLimitKey = 'test-only-private-hmac-key'
  runtime.security.trustedClientIpHeader = ''
  runtime.loginCaptchaProvider = 'none'
  runtime.turnstileInvisibleSecret = ''
  runtime.turnstileHostnames = 'shop.test'
  runtime.customerSessionSecret = 's'.repeat(48)
  runtime.customerSessionDir = directory
  discovery.mockResolvedValue({ authorization_endpoint: 'https://shopify.com/authentication/1/oauth/authorize' })
})
afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

describe('email-first Shopify login route', () => {
  it('returns the hinted authorization URL and stores a private transaction for the return path', async () => {
    const request = event({ email: ' Buyer+saved@example.com ', redirect: '/ja/product/gloves' })
    const response = await login(request.event)
    const url = new URL(response.url)
    expect(url.searchParams.get('login_hint')).toBe('Buyer+saved@example.com')
    expect(url.searchParams.get('redirect_uri')).toBe('https://shop.test/api/shopify/auth/callback')
    const cookie = String(request.event.node.res.getHeader('set-cookie'))
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('Secure')
    const id = cookie.match(/__Host-ozero_oauth=([^;]+)/)![1]
    const tx = await customerStorage().read<AuthTransaction>(id)
    expect(tx?.returnTo).toBe('/ja/product/gloves')
    expect(tx?.state).toBe(url.searchParams.get('state'))
    expect(tx).not.toHaveProperty('email')
    expect(Object.keys(response)).toEqual(['url'])
    expect(request.event.node.res.getHeader('Cache-Control')).toBe('private, no-store')
  })

  it('verifies the invisible login action before Customer Account discovery', async () => {
    runtime.loginCaptchaProvider = 'turnstile'
    runtime.turnstileInvisibleSecret = 'invisible-login-secret'
    let verifications = 0
    server.use(http.post(TURNSTILE_SITEVERIFY_URL, async ({ request }) => {
      verifications++
      expect(discovery).not.toHaveBeenCalled()
      const form = new URLSearchParams(await request.text())
      expect(form.get('secret')).toBe('invisible-login-secret')
      expect(form.get('response')).toBe('login-token')
      return HttpResponse.json({ success: true, action: 'login', hostname: 'shop.test' })
    }))

    const response = await login(event({ email: 'turnstile-login@example.com', captchaToken: 'login-token' }).event)

    expect(new URL(response.url).searchParams.get('login_hint')).toBe('turnstile-login@example.com')
    expect(verifications).toBe(1)
    expect(discovery).toHaveBeenCalledTimes(1)
  })

  it('fails closed before discovery when invisible Turnstile configuration is missing', async () => {
    runtime.loginCaptchaProvider = 'turnstile'
    await expect(login(event({ email: 'turnstile-config@example.com', captchaToken: 'login-token' }).event)).rejects.toMatchObject({
      statusCode: 503,
      statusMessage: 'Your account is temporarily unavailable. Please retry.',
    })
    expect(discovery).not.toHaveBeenCalled()
  })

  it('fails closed before discovery when the CAPTCHA provider is blank', async () => {
    runtime.loginCaptchaProvider = ''
    await expect(login(event({ email: 'blank-provider@example.com' }).event)).rejects.toMatchObject({
      statusCode: 503,
      statusMessage: 'Your account is temporarily unavailable. Please retry.',
    })
    expect(discovery).not.toHaveBeenCalled()
  })

  it('rejects a missing login challenge before discovery', async () => {
    runtime.loginCaptchaProvider = 'turnstile'
    runtime.turnstileInvisibleSecret = 'invisible-login-secret'
    await expect(login(event({ email: 'turnstile-missing@example.com' }).event)).rejects.toMatchObject({
      statusCode: 403,
      statusMessage: 'Invalid request origin.',
    })
    expect(discovery).not.toHaveBeenCalled()
  })

  it('rejects invalid envelopes before starting Customer Account discovery', async () => {
    await expect(login(event({ email: 'buyer@example.com' }, 'https://evil.test').event)).rejects.toMatchObject({
      statusCode: 403, statusMessage: 'Invalid request origin.', message: 'Invalid request origin.',
    })
    await expect(login(event({ email: 'buyer@example.com' }, 'https://shop.test', { 'sec-fetch-site': 'cross-site' }, '203.0.113.9').event)).rejects.toMatchObject({
      statusCode: 403, statusMessage: 'Invalid request origin.', message: 'Invalid request origin.',
    })
    await expect(login(event({ email: 'buyer@example.com' }, 'https://shop.test', { 'content-type': 'text/plain' }, '203.0.113.10').event)).rejects.toMatchObject({
      statusCode: 415, statusMessage: 'Invalid sign-in request.', message: 'Invalid sign-in request.',
    })
    expect(discovery).not.toHaveBeenCalled()
  })

  it.each([
    ['{', 'Invalid sign-in request.'],
    ['{}', 'Please enter a valid email address.'],
    [JSON.stringify({ email: 'bad' }), 'Please enter a valid email address.'],
  ])('rejects malformed input without contacting Shopify: %s', async (body, message) => {
    await expect(login(event(body, 'https://shop.test', {}, `203.0.113.${body.length + 20}`).event)).rejects.toMatchObject({
      statusCode: 400, statusMessage: message, message,
    })
    expect(discovery).not.toHaveBeenCalled()
  })

  it('enforces the 4,096-byte limit using actual UTF-8 bytes before discovery', async () => {
    const body = JSON.stringify({ email: 'buyer@example.com', padding: '雪'.repeat(1_360) })
    expect(body.length).toBeLessThan(4_096)
    expect(Buffer.byteLength(body)).toBeGreaterThan(4_096)
    await expect(login(event(body, 'https://shop.test', {}, '203.0.113.40', false).event)).rejects.toMatchObject({
      statusCode: 413, statusMessage: 'Invalid sign-in request.', message: 'Invalid sign-in request.',
    })
    expect(discovery).not.toHaveBeenCalled()
  })

  it('checks the envelope before missing-key failure and then fails closed for a valid envelope', async () => {
    runtime.security.rateLimitKey = ''
    const invalid = event({ email: 'buyer@example.com' }, 'https://shop.test', { 'content-type': 'text/plain' }, '203.0.113.41')
    await expect(login(invalid.event)).rejects.toMatchObject({
      statusCode: 415, statusMessage: 'Invalid sign-in request.', message: 'Invalid sign-in request.',
    })
    expect(invalid.responseHeaders.get('cache-control')).toBe('no-store')
    const valid = event({ email: 'buyer@example.com' }, 'https://shop.test', {}, '203.0.113.42')
    await expect(login(valid.event)).rejects.toMatchObject({
      statusCode: 503, statusMessage: 'Your account is temporarily unavailable. Please retry.', message: 'Your account is temporarily unavailable. Please retry.',
    })
    expect(valid.responseHeaders.get('cache-control')).toBe('no-store')
    expect(discovery).not.toHaveBeenCalled()
  })

  it('preserves the existing Customer Account configuration failure contract', async () => {
    runtime.customerSessionSecret = ''
    await expect(login(event({ email: 'config@example.com' }, 'https://shop.test', {}, '203.0.113.43').event)).rejects.toMatchObject({
      statusCode: 503, statusMessage: 'Customer sessions are not configured.', message: 'Customer sessions are not configured.',
    })
  })

  it('limits login attempts to 30 per IP with an accurate Retry-After before discovery', async () => {
    for (let count = 0; count < 30; count += 1) {
      await expect(login(event('{}', 'https://shop.test', {}, '198.51.100.30').event)).rejects.toMatchObject({ statusCode: 400 })
    }
    const denied = event('{}', 'https://shop.test', {}, '198.51.100.30')
    await expect(login(denied.event)).rejects.toMatchObject({
      statusCode: 429, statusMessage: 'Too many sign-in attempts. Please try again later.', message: 'Too many sign-in attempts. Please try again later.',
    })
    expect(denied.responseHeaders.get('retry-after')).toBe(900)
    expect(discovery).not.toHaveBeenCalled()
  })

  it('shares the 10-attempt business limit across normalized email spellings only', async () => {
    for (let count = 0; count < 10; count += 1) {
      const email = count % 2 ? ' Buyer@Example.com ' : 'buyer@example.com'
      await login(event({ email }, 'https://shop.test', {}, `198.51.100.${50 + count}`).event)
    }
    const denied = event({ email: ' BUYER@example.COM ' }, 'https://shop.test', {}, '198.51.100.70')
    await expect(login(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe(900)
    expect(discovery).toHaveBeenCalledTimes(10)
    const other = await login(event({ email: 'other@example.com' }, 'https://shop.test', {}, '198.51.100.71').event)
    expect(new URL(other.url).searchParams.get('login_hint')).toBe('other@example.com')
  })

  it('sanitizes upstream failures so the same form can retry', async () => {
    discovery.mockRejectedValue(new Error('private upstream detail'))
    await expect(login(event({ email: 'retry@example.com' }, 'https://shop.test', {}, '203.0.113.90').event)).rejects.toMatchObject({ statusCode: 502, statusMessage: 'Your account is temporarily unavailable. Please retry.' })
  })
  it.each([false, true])('stores rememberMe=%s privately for the callback', async rememberMe => {
    const request = event({ email: `remember-${rememberMe}@example.com`, redirect: '/account', rememberMe })
    const response = await login(request.event)
    const cookie = String(request.event.node.res.getHeader('set-cookie'))
    const id = cookie.match(/__Host-ozero_oauth=([^;]+)/)![1]
    expect((await customerStorage().read<AuthTransaction>(id))?.rememberMe).toBe(rememberMe)
    expect(new URL(response.url).searchParams.has('rememberMe')).toBe(false)
    expect(new URL(response.url).searchParams.get('prompt')).toBe('login')
  })

})
