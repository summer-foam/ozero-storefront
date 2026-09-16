import { $fetch } from 'ofetch'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../msw/server'
import { assertEmailChangeSender, createAccountMailTransport } from '../../../server/utils/account-mail/transport'
import { verificationMail } from '../../../server/utils/account-mail/templates'

describe('account mail delivery', () => {
  it('blocks a Resend test sender before starting dual-mailbox delivery', () => {
    for (const from of ['onboarding@resend.dev', 'OZERO <onboarding@resend.dev>', 'OZERO <ONBOARDING@RESEND.DEV>']) {
      expect(() => assertEmailChangeSender({ provider: 'resend', from })).toThrow('Email changes are temporarily unavailable. Please contact support.')
    }
    expect(() => assertEmailChangeSender({ provider: 'resend', from: 'OZERO <account@mail.example.com>' })).not.toThrow()
    expect(() => assertEmailChangeSender({ provider: 'http', from: 'account@example.com' })).not.toThrow()
  })
  it.each(['resend', 'http'])('uses bounded authenticated %s delivery and the provider receipt', async provider => {
    let calls = 0
    server.use(http.post(provider === 'resend' ? 'https://api.resend.com/emails' : 'https://mail.example.com/send', async ({ request }) => {
      calls++
      expect(request.headers.get('authorization')).toBe('Bearer private-test-key')
      expect(request.headers.get('idempotency-key')).toBe('email-change/request/old')
      expect(await request.json()).toMatchObject({ from: 'OZERO <account@example.com>', to: ['old@example.com'], text: expect.stringContaining('123456') })
      return HttpResponse.json({ id: 'receipt' })
    }))
    await createAccountMailTransport({ provider, from: 'OZERO <account@example.com>', resendApiKey: 'private-test-key', httpUrl: 'https://mail.example.com/send', httpToken: 'private-test-key' }, $fetch).send(verificationMail('old@example.com', '123456', 'en', 'old', 'request'))
    expect(calls).toBe(1)
  })
  it('maps account mail to the Plunk transactional API without changing marketing consent', async () => {
    let calls = 0
    server.use(http.post('https://mail-api.ozero.cc/v1/send', async ({ request }) => {
      calls++
      expect(request.headers.get('authorization')).toBe('Bearer sk_private-test-key')
      expect(request.headers.get('idempotency-key')).toBe('email-change/request/old')
      const body = await request.json()
      expect(body).toMatchObject({
        from: { name: 'OZERO', email: 'account@ozero.cc' },
        to: 'old@example.com',
        subject: expect.any(String),
        body: expect.stringContaining('123456'),
        reply: 'reply@ozero.cc',
        attachments: [{ filename: 'proof.txt', content: 'dGVzdA==', contentType: 'text/plain' }],
      })
      expect(body).not.toHaveProperty('subscribed')
      expect(body).not.toHaveProperty('text')
      return HttpResponse.json({ success: true, data: { emails: [{ email: 'plunk-email-id' }] } })
    }))
    await createAccountMailTransport({
      provider: 'plunk', from: 'OZERO <account@ozero.cc>', plunkApiUrl: 'https://mail-api.ozero.cc', plunkApiKey: 'sk_private-test-key',
    }, $fetch).send({
      ...verificationMail('old@example.com', '123456', 'en', 'old', 'request'),
      replyTo: 'reply@ozero.cc',
      attachments: [{ filename: 'proof.txt', type: 'text/plain', content: 'dGVzdA==' }],
    })
    expect(calls).toBe(1)
  })
  it.each([
    { success: true, data: { emails: [] } },
    { success: true, data: { emails: [{ email: '' }] } },
    { success: false, data: { emails: [{ email: 'ignored' }] } },
  ])('rejects malformed Plunk success envelopes', async response => {
    server.use(http.post('https://mail-api.ozero.cc/v1/send', () => HttpResponse.json(response)))
    const mail = createAccountMailTransport({ provider: 'plunk', from: 'account@ozero.cc', plunkApiUrl: 'https://mail-api.ozero.cc', plunkApiKey: 'sk_secret' }, $fetch)
    await expect(mail.send(verificationMail('old@example.com', '123456', 'en', 'old', 'request'))).rejects.toThrow('Verification email could not be delivered. Please retry later.')
  })
  it('forwards Reply-To and attachments without changing the fixed recipient', async () => {
    server.use(http.post('https://api.resend.com/emails', async ({ request }) => {
      expect(await request.json()).toMatchObject({
        to: ['care@example.com'], reply_to: 'shopper@example.com',
        attachments: [{ filename: 'photo.jpg', content: '/9j/', content_type: 'image/jpeg' }],
      })
      return HttpResponse.json({ id: 'receipt' })
    }))
    await createAccountMailTransport({ provider: 'resend', from: 'contact@example.com', resendApiKey: 'secret' }, $fetch).send({
      to: 'care@example.com', replyTo: 'shopper@example.com', subject: 'Contact request', text: 'Message', html: '<p>Message</p>',
      idempotencyKey: 'contact/request/digest', attachments: [{ filename: 'photo.jpg', type: 'image/jpeg', content: '/9j/' }],
    })
  })
  it('sanitizes provider failures and never retries or falls back', async () => {
    let calls = 0
    server.use(http.post('https://api.resend.com/emails', () => { calls++; return HttpResponse.json({ message: 'sensitive upstream detail' }, { status: 503 }) }))
    await expect(createAccountMailTransport({ provider: 'resend', from: 'account@example.com', resendApiKey: 'secret' }, $fetch).send(verificationMail('old@example.com', '123456', 'en', 'old', 'request'))).rejects.toThrow('Verification email could not be delivered. Please retry later.')
    expect(calls).toBe(1)
  })
  it('fails closed for an uninstalled SMTP adapter, unknown provider and unsafe HTTP configuration', () => {
    for (const config of [
      { provider: 'smtp', smtpHost: 'mail.example.com' },
      { provider: 'bad' },
      { provider: 'http', httpUrl: 'http://mail.example.com/send', httpToken: 'secret' },
      { provider: 'plunk', plunkApiUrl: 'http://mail.example.com', plunkApiKey: 'sk_secret' },
      { provider: 'plunk', plunkApiUrl: 'https://user@mail.example.com', plunkApiKey: 'sk_secret' },
      { provider: 'plunk', plunkApiUrl: 'https://mail.example.com/#fragment', plunkApiKey: 'sk_secret' },
      { provider: 'plunk', plunkApiUrl: 'https://mail.example.com', plunkApiKey: '' },
      { provider: 'plunk', plunkApiUrl: 'https://mail.example.com', plunkApiKey: 'sk_secret\nforged' },
    ]) expect(() => createAccountMailTransport({ from: 'account@example.com', ...config }, $fetch)).toThrow('not configured')
  })
  it('escapes dynamic template contents in all storefront languages', () => {
    for (const locale of ['en', 'ja', 'ko'] as const) expect(verificationMail('old@example.com', '<script>', locale, 'old', 'request').html).not.toContain('<script>')
  })
})
