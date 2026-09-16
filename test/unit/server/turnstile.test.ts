import { describe, expect, it, vi } from 'vitest'
import {
  TURNSTILE_SITEVERIFY_URL,
  TurnstileError,
  verifyTurnstile,
  type TurnstileDependencies,
  type TurnstileVerification,
} from '../../../server/utils/security/turnstile'

const secret = 'private-turnstile-secret'
const token = 'fresh-turnstile-token'

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function request(overrides: Partial<TurnstileVerification> = {}): TurnstileVerification {
  return {
    provider: 'turnstile',
    token,
    secret,
    hostnames: ' shop.example.com,shop.example.com , checkout.example.com ',
    action: 'contact',
    remoteIp: '203.0.113.9',
    ...overrides,
  }
}

function dependencies(value: unknown): TurnstileDependencies & { fetch: ReturnType<typeof vi.fn>, timeoutSignal: ReturnType<typeof vi.fn> } {
  return {
    fetch: vi.fn().mockResolvedValue(jsonResponse(value)),
    timeoutSignal: vi.fn().mockReturnValue(new AbortController().signal),
  }
}

async function expectStatus(promise: Promise<void>, statusCode: 403 | 503) {
  await expect(promise).rejects.toMatchObject({
    name: 'TurnstileError',
    statusCode,
    message: 'Turnstile verification failed',
  })
}

describe('Turnstile Siteverify', () => {
  it('leaves the provider-none development path unchanged without contacting Siteverify', async () => {
    const deps = dependencies({ success: true })

    await expect(verifyTurnstile(request({ provider: 'none', token: undefined, secret: '', hostnames: '' }), deps)).resolves.toBeUndefined()
    expect(deps.fetch).not.toHaveBeenCalled()
    expect(deps.timeoutSignal).not.toHaveBeenCalled()
  })

  it.each([
    ['contact', 'managed-secret'],
    ['guest_order_lookup', 'managed-secret'],
    ['newsletter', 'invisible-secret'],
    ['login', 'invisible-secret'],
  ] as const)('accepts a valid %s response and posts the canonical private form', async (action, configuredSecret) => {
    const deps = dependencies({ success: true, action, hostname: 'shop.example.com' })

    await verifyTurnstile(request({ action, secret: configuredSecret }), deps)

    expect(deps.timeoutSignal).toHaveBeenCalledWith(10_000)
    expect(deps.fetch).toHaveBeenCalledTimes(1)
    const [url, init] = deps.fetch.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(TURNSTILE_SITEVERIFY_URL)
    expect(init).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(new URLSearchParams(String(init.body))).toEqual(new URLSearchParams({
      secret: configuredSecret,
      response: token,
      remoteip: '203.0.113.9',
    }))
  })

  it.each([
    undefined,
    '',
    '   ',
    'x'.repeat(2_049),
    '雪'.repeat(700),
  ])('rejects a missing or oversized token before Siteverify', async invalidToken => {
    const deps = dependencies({ success: true, action: 'contact', hostname: 'shop.example.com' })

    await expectStatus(verifyTurnstile(request({ token: invalidToken }), deps), 403)
    expect(deps.fetch).not.toHaveBeenCalled()
  })

  it.each([
    { provider: 'custom', secret, hostnames: 'shop.example.com' },
    { provider: 'turnstile', secret: '', hostnames: 'shop.example.com' },
    { provider: 'turnstile', secret, hostnames: '' },
    { provider: 'turnstile', secret, hostnames: ' ,  , ' },
  ])('fails closed when provider configuration is unavailable: %j', async configuration => {
    const deps = dependencies({ success: true, action: 'contact', hostname: 'shop.example.com' })

    await expectStatus(verifyTurnstile(request(configuration), deps), 503)
    expect(deps.fetch).not.toHaveBeenCalled()
  })

  it('reports unavailable configuration before inspecting a missing token', async () => {
    const deps = dependencies({ success: true, action: 'contact', hostname: 'shop.example.com' })

    await expectStatus(verifyTurnstile(request({ token: undefined, secret: '' }), deps), 503)
    expect(deps.fetch).not.toHaveBeenCalled()
  })

  it('maps a ten-second timeout to an unavailable response', async () => {
    const timeoutSignal = vi.fn().mockReturnValue(AbortSignal.abort(new DOMException('timed out', 'TimeoutError')))
    const fetch = vi.fn().mockRejectedValue(new DOMException('timed out', 'TimeoutError'))

    await expectStatus(verifyTurnstile(request(), { fetch, timeoutSignal }), 503)
    expect(timeoutSignal).toHaveBeenCalledWith(10_000)
  })

  it('maps network failures to an unavailable response without exposing private values', async () => {
    const privateDetail = `${secret}:${token}`
    const fetch = vi.fn().mockRejectedValue(new Error(privateDetail))

    let failure: unknown
    try {
      await verifyTurnstile(request(), { fetch })
    }
    catch (error) {
      failure = error
    }
    expect(failure).toBeInstanceOf(TurnstileError)
    expect(failure).toMatchObject({ statusCode: 503, message: 'Turnstile verification failed' })
    expect(String(failure)).not.toContain(privateDetail)
    expect(String(failure)).not.toContain(secret)
    expect(String(failure)).not.toContain(token)
  })

  it.each([
    ['non-2xx response', () => jsonResponse({ success: false }, 502)],
    ['malformed JSON', () => new Response('{', { status: 200 })],
    ['malformed success response', () => jsonResponse({ success: true, action: 'contact', hostname: 42 })],
  ])('maps a %s to an unavailable response', async (_name, response) => {
    const fetch = vi.fn().mockResolvedValue(response())
    await expectStatus(verifyTurnstile(request(), { fetch }), 503)
  })

  it.each([
    ['invalid token', { success: false, 'error-codes': ['invalid-input-response'] }],
    ['expired or duplicate token', { success: false, 'error-codes': ['timeout-or-duplicate'] }],
    ['action mismatch', { success: true, action: 'login', hostname: 'shop.example.com' }],
    ['hostname mismatch', { success: true, action: 'contact', hostname: 'evil.example.com' }],
  ])('maps %s to a forbidden response', async (_name, result) => {
    await expectStatus(verifyTurnstile(request(), dependencies(result)), 403)
  })
})
