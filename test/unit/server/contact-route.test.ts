import { createServer, request as nodeRequest, type Server } from 'node:http'
import { createApp, toNodeListener } from 'h3'
import { http, passthrough, HttpResponse } from 'msw'
import { server as mockServer } from '../../msw/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TURNSTILE_SITEVERIFY_URL } from '../../../server/utils/security/turnstile'
let handler: Awaited<typeof import('../../../server/api/contact.post')>['default']

const mocks = vi.hoisted(() => ({
  config: {
    public: { siteUrl: 'https://www.ozero.com' }, contactCaptchaProvider: 'none' as string,
    turnstileManagedSecret: '', turnstileHostnames: 'www.ozero.com',
    security: { rateLimitKey: 'test-only-private-hmac-key', trustedClientIpHeader: 'cf-connecting-ip' },
    contactClientIpHeader: '',
    contactEmail: { provider: 'resend', from: 'OZERO <contact@example.com>', to: 'care@example.com', resendApiKey: 'contact-secret', httpUrl: '', httpToken: '', plunkApiUrl: '', plunkApiKey: '' },
    accountEmail: { provider: '', from: '', resendApiKey: '', httpUrl: '', httpToken: '', plunkApiUrl: '', plunkApiKey: '' },
  },
  bodyReadStarted: undefined as undefined | (() => void),
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => mocks.config }))
vi.mock('~~/server/utils/contact/guard', async original => {
  const actual = await original<typeof import('~~/server/utils/contact/guard')>()
  return {
    ...actual,
    readContactBody: async (...args: Parameters<typeof actual.readContactBody>) => {
      mocks.bodyReadStarted?.()
      return actual.readContactBody(...args)
    },
  }
})
vi.mock('~~/server/utils/security/json-mutation', async original => {
  const actual = await original<typeof import('~~/server/utils/security/json-mutation')>()
  return {
    ...actual,
    readBoundedJsonBody: async (...args: Parameters<typeof actual.readBoundedJsonBody>) => {
      mocks.bodyReadStarted?.()
      return actual.readBoundedJsonBody(...args)
    },
  }
})

describe('contact HTTP endpoint', () => {
  let server: Server
  let url: string
  let sends: number
  let ipSequence = 0
  const body = {
    requestId: '018f47a1-1d2b-7c3d-8e4f-123456789abc',
    name: 'Ada Lovelace', email: 'shopper@example.com', phone: '+1 415 555 0100', category: 'order-support',
    subject: 'Where is my order?', message: 'Please help me find the shipment for my winter gloves.', orderNumber: 'OZERO-1001',
    locale: 'en', attachments: [{ filename: 'photo.jpg', type: 'image/jpeg', content: '/9j/' }],
  }
  const post = (input: unknown = body, headers: Record<string, string> = {}, raw = false) => fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json', origin: 'https://www.ozero.com', 'sec-fetch-site': 'same-origin',
      'cf-connecting-ip': `198.51.100.${++ipSequence}`, ...headers,
    },
    body: raw ? String(input) : JSON.stringify(input),
  })

  beforeEach(async () => {
    vi.resetModules()
    handler = (await import('../../../server/api/contact.post')).default
    sends = 0
    mocks.bodyReadStarted = undefined
    mocks.config.contactCaptchaProvider = 'none'
    mocks.config.turnstileManagedSecret = ''
    mocks.config.turnstileHostnames = 'www.ozero.com'
    mocks.config.security.rateLimitKey = 'test-only-private-hmac-key'
    mocks.config.security.trustedClientIpHeader = 'cf-connecting-ip'
    mocks.config.contactClientIpHeader = ''
    Object.assign(mocks.config.contactEmail, { provider: 'resend', from: 'OZERO <contact@example.com>', to: 'care@example.com', resendApiKey: 'contact-secret' })
    mockServer.use(http.post('https://api.resend.com/emails', async ({ request }) => {
      sends++
      expect(request.headers.get('authorization')).toBe('Bearer contact-secret')
      expect(await request.json()).toMatchObject({
        from: 'OZERO <contact@example.com>', to: ['care@example.com'], reply_to: 'shopper@example.com',
        attachments: [{ filename: 'photo.jpg', content: '/9j/', content_type: 'image/jpeg' }],
      })
      return HttpResponse.json({ id: 'contact-receipt' })
    }))
    const app = createApp(); app.use('/api/contact', handler)
    server = createServer(toNodeListener(app))
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    url = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/contact`
    mockServer.use(http.post(url, () => passthrough()))
  })
  afterEach(async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())) })

  it('delivers validated fields and images to the configured recipient', async () => {
    const response = await post(body, { 'cf-connecting-ip': '192.0.2.44' })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, message: 'Thank you for your message.' })
    expect(sends).toBe(1)
  })

  it('verifies the managed contact action before delivering the message', async () => {
    mocks.config.contactCaptchaProvider = 'turnstile'
    mocks.config.turnstileManagedSecret = 'managed-contact-secret'
    let verifications = 0
    mockServer.use(http.post(TURNSTILE_SITEVERIFY_URL, async ({ request }) => {
      verifications++
      expect(sends).toBe(0)
      const form = new URLSearchParams(await request.text())
      expect(form.get('secret')).toBe('managed-contact-secret')
      expect(form.get('response')).toBe('contact-token')
      expect(form.get('remoteip')).toBe('192.0.2.45')
      return HttpResponse.json({ success: true, action: 'contact', hostname: 'www.ozero.com' })
    }))

    const response = await post({ ...body, captchaToken: 'contact-token' }, { 'cf-connecting-ip': '192.0.2.45' })

    expect(response.status).toBe(200)
    expect(verifications).toBe(1)
    expect(sends).toBe(1)
  })

  it('delivers the contact form through the private Plunk provider configuration', async () => {
    Object.assign(mocks.config.contactEmail, {
      provider: 'plunk', from: 'OZERO <notify@ozero.cc>', plunkApiUrl: 'https://mail-api.ozero.cc', plunkApiKey: 'sk_contact-secret',
    })
    mockServer.use(http.post('https://mail-api.ozero.cc/v1/send', async ({ request }) => {
      sends++
      expect(request.headers.get('authorization')).toBe('Bearer sk_contact-secret')
      expect(await request.json()).toMatchObject({
        from: { name: 'OZERO', email: 'notify@ozero.cc' }, to: 'care@example.com', reply: 'shopper@example.com',
        attachments: [{ filename: 'photo.jpg', content: '/9j/', contentType: 'image/jpeg' }],
      })
      return HttpResponse.json({ success: true, data: { emails: [{ email: 'plunk-contact-id' }] } })
    }))
    const response = await post()
    expect(response.status).toBe(200)
    expect(sends).toBe(1)
  })

  it('returns stable field errors and never sends invalid input', async () => {
    const response = await post({ ...body, category: '', subject: '' })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ data: { code: 'invalid', errors: { category: 'required', subject: 'required' } } })
    expect(sends).toBe(0)
  })

  it('fails closed before sending when Turnstile is configured without its secret', async () => {
    mocks.config.contactCaptchaProvider = 'turnstile'
    const response = await post({ ...body, captchaToken: 'fake' })
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ data: { code: 'unavailable' } })
    expect(sends).toBe(0)
  })

  it('fails closed before sending when the CAPTCHA provider is blank', async () => {
    mocks.config.contactCaptchaProvider = ''
    const response = await post(body)
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ data: { code: 'unavailable' } })
    expect(sends).toBe(0)
  })

  it('does not expose private Siteverify error codes', async () => {
    mocks.config.contactCaptchaProvider = 'turnstile'
    mocks.config.turnstileManagedSecret = 'managed-contact-secret'
    mockServer.use(http.post(TURNSTILE_SITEVERIFY_URL, () => HttpResponse.json({
      success: false,
      'error-codes': ['invalid-input-secret'],
    })))
    const response = await post({ ...body, captchaToken: 'contact-token' })
    expect(response.status).toBe(503)
    const text = await response.text()
    expect(text).not.toContain('invalid-input-secret')
    expect(text).not.toContain('managed-contact-secret')
    expect(text).not.toContain('contact-token')
    expect(sends).toBe(0)
  })

  it('maps an oversized Turnstile token to the sanitized contact verification response', async () => {
    mocks.config.contactCaptchaProvider = 'turnstile'
    mocks.config.turnstileManagedSecret = 'managed-contact-secret'
    const response = await post({ ...body, captchaToken: 'x'.repeat(2_049) })
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ data: { code: 'captchaFailed' } })
    expect(sends).toBe(0)
  })

  it('rejects cross-origin and missing mail configuration without sending', async () => {
    expect((await post(body, { origin: 'https://evil.test' })).status).toBe(403)
    mocks.config.contactEmail.to = ''
    const response = await post()
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ data: { code: 'unavailable' } })
    expect(sends).toBe(0)
  })

  it('rejects missing Origin, cross-site metadata, and non-JSON before sending', async () => {
    const missingOrigin = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', 'cf-connecting-ip': '192.0.2.60' },
      body: JSON.stringify(body),
    })
    expect(missingOrigin.status).toBe(403)
    expect((await post(body, { 'sec-fetch-site': 'cross-site', 'cf-connecting-ip': '192.0.2.61' })).status).toBe(403)
    expect((await post(body, { 'content-type': 'text/plain', 'cf-connecting-ip': '192.0.2.62' })).status).toBe(415)
    expect(sends).toBe(0)
  })

  it('enforces the 14,000,000-byte stream limit using actual UTF-8 bytes before sending', async () => {
    const serialized = JSON.stringify({ ...body, message: '雪'.repeat(4_666_660), attachments: [] })
    expect(serialized.length).toBeLessThan(14_000_000)
    expect(Buffer.byteLength(serialized)).toBeGreaterThan(14_000_000)
    const response = await post(serialized, { 'cf-connecting-ip': '192.0.2.63' }, true)
    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({ data: { code: 'tooLarge' } })
    const recovered = await post(body, { 'cf-connecting-ip': '192.0.2.63' })
    expect(recovered.status).toBe(200)
    expect(sends).toBe(1)
  })

  it('releases the body-read slot after malformed JSON and accepts the next same-IP request', async () => {
    const malformed = await post('{', { 'cf-connecting-ip': '192.0.2.68' }, true)
    expect(malformed.status).toBe(400)
    expect(await malformed.json()).toMatchObject({
      statusMessage: 'Check the submitted fields and try again.',
      message: 'Check the submitted fields and try again.',
      data: { code: 'invalid' },
    })
    const recovered = await post(body, { 'cf-connecting-ip': '192.0.2.68' })
    expect(recovered.status).toBe(200)
    expect(sends).toBe(1)
  })

  it('checks the envelope before missing-key failure and then fails closed for a valid envelope', async () => {
    mocks.config.security.rateLimitKey = ''
    const invalid = await post(body, { 'content-type': 'text/plain', 'cf-connecting-ip': '192.0.2.64' })
    expect(invalid.status).toBe(415)
    expect(invalid.headers.get('cache-control')).toContain('no-store')
    const valid = await post(body, { 'cf-connecting-ip': '192.0.2.65' })
    expect(valid.status).toBe(503)
    expect(valid.headers.get('cache-control')).toContain('no-store')
    expect(await valid.json()).toMatchObject({ data: { code: 'unavailable' } })
    expect(sends).toBe(0)
  })

  it('limits contact bodies to five attempts per IP with an accurate Retry-After before sending', async () => {
    for (let count = 0; count < 5; count += 1) {
      expect((await post('{', { 'cf-connecting-ip': '192.0.2.66' }, true)).status).toBe(400)
    }
    const denied = await post('{', { 'cf-connecting-ip': '192.0.2.66' }, true)
    expect(denied.status).toBe(429)
    expect(denied.headers.get('retry-after')).toBe('900')
    expect(sends).toBe(0)
  })

  it('falls back to the legacy Contact client-IP header when the shared header is blank', async () => {
    mocks.config.security.trustedClientIpHeader = '   '
    mocks.config.contactClientIpHeader = 'cf-connecting-ip'

    for (let count = 0; count < 6; count += 1) {
      const response = await post('{', { 'cf-connecting-ip': `192.0.2.${70 + count}` }, true)
      expect(response.status).toBe(400)
    }
    expect(sends).toBe(0)
  })

  it('uses the shared client-IP header instead of the legacy Contact header when both are configured', async () => {
    mocks.config.security.trustedClientIpHeader = 'cf-connecting-ip'
    mocks.config.contactClientIpHeader = 'x-real-ip'

    for (let count = 0; count < 5; count += 1) {
      expect((await post('{', {
        'cf-connecting-ip': '192.0.2.80',
        'x-real-ip': `198.51.100.${80 + count}`,
      }, true)).status).toBe(400)
    }
    const denied = await post('{', {
      'cf-connecting-ip': '192.0.2.80',
      'x-real-ip': '198.51.100.85',
    }, true)
    expect(denied.status).toBe(429)
    expect(denied.headers.get('retry-after')).toBe('900')
    expect(sends).toBe(0)
  })

  it.each([
    ['x-forwarded-for', 'cf-connecting-ip'],
    ['', 'x-forwarded-for'],
  ])('fails closed when the selected shared/legacy client-IP header is invalid: %s / %s', async (shared, legacy) => {
    mocks.config.security.trustedClientIpHeader = shared
    mocks.config.contactClientIpHeader = legacy

    const response = await post(body, {
      'cf-connecting-ip': '192.0.2.90',
      'x-forwarded-for': '198.51.100.90',
    })
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ data: { code: 'unavailable' } })
    expect(sends).toBe(0)
  })

  it('allows only one concurrent body read per IP and releases the slot after that read', async () => {
    let bodyReadStarted!: () => void
    const started = new Promise<void>(resolve => { bodyReadStarted = resolve })
    mocks.bodyReadStarted = bodyReadStarted
    let firstRequest: ReturnType<typeof nodeRequest>
    const firstResponse = new Promise<{ status: number }>((resolve, reject) => {
      firstRequest = nodeRequest(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json', origin: 'https://www.ozero.com', 'sec-fetch-site': 'same-origin',
          'cf-connecting-ip': '192.0.2.67',
        },
      }, (response) => {
        response.resume()
        response.on('end', () => resolve({ status: response.statusCode || 0 }))
      })
      firstRequest.on('error', reject)
      firstRequest.flushHeaders()
    })
    await started
    let denialError: unknown
    try {
      const denied = await post(body, { 'cf-connecting-ip': '192.0.2.67' })
      expect(denied.status).toBe(429)
      expect(denied.headers.get('retry-after')).toBe('1')
      expect(await denied.json()).toMatchObject({
        statusMessage: 'Too many contact requests. Try again later.',
        message: 'Too many contact requests. Try again later.',
        data: { code: 'rateLimited' },
      })
      expect(sends).toBe(0)
    } catch (error) {
      denialError = error
    } finally {
      firstRequest!.end(JSON.stringify(body))
    }
    expect((await firstResponse).status).toBe(200)
    expect(sends).toBe(1)
    if (denialError) throw denialError
    const third = await post(body, { 'cf-connecting-ip': '192.0.2.67' })
    expect(third.status).toBe(200)
    expect(sends).toBe(2)
  })

  it('sanitizes provider failures and sends only once', async () => {
    mockServer.use(http.post('https://api.resend.com/emails', () => { sends++; return HttpResponse.json({ message: 'private provider detail' }, { status: 503 }) }))
    const response = await post()
    expect(response.status).toBe(502)
    const text = await response.text()
    expect(text).not.toContain('private provider detail')
    expect(text).not.toContain('contact-secret')
    expect(text).not.toContain(body.email)
    expect(JSON.parse(text)).toMatchObject({ data: { code: 'sendFailed' } })
    expect(sends).toBe(1)
  })
})
