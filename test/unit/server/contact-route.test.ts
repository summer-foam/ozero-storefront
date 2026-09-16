import { createServer, type Server } from 'node:http'
import { createApp, toNodeListener } from 'h3'
import { http, passthrough, HttpResponse } from 'msw'
import { server as mockServer } from '../../msw/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../../../server/api/contact.post'

const mocks = vi.hoisted(() => ({
  config: {
    public: { siteUrl: 'https://www.ozero.com' }, contactCaptchaProvider: 'none' as string,
    contactEmail: { provider: 'resend', from: 'OZERO <contact@example.com>', to: 'care@example.com', resendApiKey: 'contact-secret', httpUrl: '', httpToken: '', plunkApiUrl: '', plunkApiKey: '' },
    accountEmail: { provider: '', from: '', resendApiKey: '', httpUrl: '', httpToken: '', plunkApiUrl: '', plunkApiKey: '' },
  },
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => mocks.config }))

describe('contact HTTP endpoint', () => {
  let server: Server
  let url: string
  let sends: number
  const body = {
    requestId: '018f47a1-1d2b-7c3d-8e4f-123456789abc',
    name: 'Ada Lovelace', email: 'shopper@example.com', phone: '+1 415 555 0100', category: 'order-support',
    subject: 'Where is my order?', message: 'Please help me find the shipment for my winter gloves.', orderNumber: 'OZERO-1001',
    locale: 'en', attachments: [{ filename: 'photo.jpg', type: 'image/jpeg', content: '/9j/' }],
  }
  const post = (input: unknown = body, headers = {}) => fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://www.ozero.com', 'sec-fetch-site': 'same-origin', ...headers }, body: JSON.stringify(input),
  })

  beforeEach(async () => {
    sends = 0
    mocks.config.contactCaptchaProvider = 'none'
    ;(mocks.config as typeof mocks.config & { contactClientIpHeader?: string }).contactClientIpHeader = ''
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
    ;(mocks.config as typeof mocks.config & { contactClientIpHeader?: string }).contactClientIpHeader = 'cf-connecting-ip'
    const response = await post(body, { 'cf-connecting-ip': '192.0.2.44' })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, message: 'Thank you for your message.' })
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

  it('fails closed before sending when CAPTCHA is configured without a verifier', async () => {
    mocks.config.contactCaptchaProvider = 'turnstile'
    const response = await post({ ...body, captchaToken: 'fake' })
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ data: { code: 'unavailable' } })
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
