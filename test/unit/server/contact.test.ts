import { Readable } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import type { ContactSubmission } from '../../../types/contact'
import {
  ContactError,
  createContactRateLimiter,
  readContactBody,
  resolveContactClientIp,
  validateContactRequest,
  validateContactSubmission,
  verifyContactCaptcha,
} from '../../../server/utils/contact/guard'
import { buildContactMail, resolveContactMailConfig } from '../../../server/utils/contact/mail'

const image = (type: 'image/jpeg' | 'image/png' | 'image/webp', bytes?: Buffer) => ({
  filename: '../photo.jpg', type, content: (bytes ?? Buffer.from([0xff, 0xd8, 0xff, 0x01])).toString('base64'),
})
const valid = (): ContactSubmission => ({
  requestId: '018f47a1-1d2b-7c3d-8e4f-123456789abc',
  name: 'Ada Lovelace', email: 'shopper@example.com', phone: '+1 415 555 0100',
  category: 'order-support', subject: 'Where is my order?',
  message: 'Please help me find the shipment for my winter gloves.', orderNumber: 'OZERO-1001',
  locale: 'en', attachments: [image('image/jpeg')],
})
const rejection = (run: () => unknown, code: string) => {
  try { run() } catch (error) { expect(error).toMatchObject({ code }); return }
  throw new Error(`Expected ${code}`)
}

describe('contact server guards', () => {
  it('accepts Korean requests and preserves the language and Korean text in support mail', () => {
    const input = validateContactSubmission({ ...valid(), locale: 'ko', subject: '주문 배송 문의', message: '주문한 겨울 장갑의 배송 상태를 확인해 주세요.' })
    const mail = buildContactMail(input, 'care@example.com')
    expect(input.locale).toBe('ko')
    expect(mail.text).toContain('Locale: ko')
    expect(mail.html).toContain('주문 배송 문의')
  })
  it('normalizes the submission and makes attachment filenames safe', () => {
    expect(validateContactSubmission(valid())).toMatchObject({
      email: 'shopper@example.com', attachments: [{ filename: 'photo.jpg', type: 'image/jpeg' }],
    })
    const disguised = valid()
    disguised.attachments[0]!.filename = '../malicious.exe'
    expect(validateContactSubmission(disguised).attachments[0]!.filename).toBe('malicious.jpg')
  })

  it('enforces five attachments and the exact 10 MB decoded boundary', () => {
    rejection(() => validateContactSubmission({ ...valid(), attachments: Array.from({ length: 6 }, () => image('image/jpeg')) }), 'tooManyFiles')
    const exact = Buffer.alloc(10_000_000); exact.set([0xff, 0xd8, 0xff])
    expect(validateContactSubmission({ ...valid(), attachments: [image('image/jpeg', exact)] }).attachments).toHaveLength(1)
    const over = Buffer.alloc(10_000_001); over.set([0xff, 0xd8, 0xff])
    rejection(() => validateContactSubmission({ ...valid(), attachments: [image('image/jpeg', over)] }), 'tooLarge')
  })

  it.each([
    image('image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0x01])),
    image('image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    image('image/webp', Buffer.from('RIFF0000WEBP')),
  ])('accepts canonical Base64 whose bytes match %s', attachment => {
    expect(validateContactSubmission({ ...valid(), attachments: [attachment] }).attachments).toHaveLength(1)
  })

  it.each([
    image('image/png'),
    image('image/jpeg', Buffer.from('not image bytes')),
    { ...image('image/jpeg'), content: '////=' },
    { ...image('image/jpeg'), type: 'image/gif' as 'image/jpeg' },
  ])('rejects spoofed, malformed or unsupported image data', attachment => {
    rejection(() => validateContactSubmission({ ...valid(), attachments: [attachment] }), 'fileType')
  })

  it('rejects invalid JSON shape with field error details', () => {
    try { validateContactSubmission({ ...valid(), category: '', subject: '' }) } catch (error) {
      expect(error).toMatchObject({ code: 'invalid', errors: { category: 'required', subject: 'required' } })
      return
    }
    throw new Error('Expected invalid')
  })

  it('requires JSON and same-origin browser requests', () => {
    expect(() => validateContactRequest('text/plain', 'same-origin', 'https://www.ozero.com', 'https://www.ozero.com')).toThrow()
    expect(() => validateContactRequest('application/json', 'cross-site', 'https://evil.test', 'https://www.ozero.com')).toThrow()
    expect(() => validateContactRequest('application/json; charset=utf-8', 'same-origin', 'https://www.ozero.com', 'https://www.ozero.com')).not.toThrow()
  })

  it('bounds the JSON stream before parsing', async () => {
    await expect(readContactBody(Readable.from(['{"ok":true}']), '11')).resolves.toEqual({ ok: true })
    await expect(readContactBody(Readable.from(['x']), '14000001')).rejects.toMatchObject({ code: 'tooLarge' })
    await expect(readContactBody(Readable.from(['{']))).rejects.toMatchObject({ code: 'invalid' })
  })

  it('rate limits by socket IP without retaining the raw address', () => {
    const limiter = createContactRateLimiter()
    for (let i = 0; i < 5; i++) expect(limiter.allow('192.0.2.10', 1_000)).toBe(true)
    expect(limiter.allow('192.0.2.10', 1_000)).toBe(false)
    expect(limiter.allow('192.0.2.11', 1_000)).toBe(true)
    expect(limiter.allow('192.0.2.10', 901_001)).toBe(true)
  })

  it('can separate clients behind one socket through an explicitly trusted single-IP header', () => {
    const limiter = createContactRateLimiter()
    const first = resolveContactClientIp('10.0.0.10', 'cf-connecting-ip', '192.0.2.10')
    const second = resolveContactClientIp('10.0.0.10', 'cf-connecting-ip', '192.0.2.11')
    for (let i = 0; i < 5; i++) expect(limiter.allow(first, 1_000)).toBe(true)
    expect(limiter.allow(first, 1_000)).toBe(false)
    expect(limiter.allow(second, 1_000)).toBe(true)
  })

  it('ignores an unconfigured proxy header and normalizes the socket mapped-IPv4 address', () => {
    expect(resolveContactClientIp('::ffff:127.0.0.1', '', '198.51.100.50')).toBe('127.0.0.1')
  })

  it.each([
    ['x-forwarded-for', '192.0.2.10'],
    ['x-real-ip', '192.0.2.10, 198.51.100.2'],
    ['cf-connecting-ip', undefined],
  ])('fails closed for unsafe or malformed trusted client IP input', (header, value) => {
    rejection(() => resolveContactClientIp('10.0.0.10', header, value), 'unavailable')
  })

  it('fails closed for configured CAPTCHA and supports an injected verifier', async () => {
    await expect(verifyContactCaptcha('turnstile', 'token', { ip: '127.0.0.1' })).rejects.toMatchObject({ code: 'unavailable' })
    await expect(verifyContactCaptcha('turnstile', '', { ip: '127.0.0.1' }, vi.fn())).rejects.toMatchObject({ code: 'captchaRequired' })
    await expect(verifyContactCaptcha('turnstile', 'bad', { ip: '127.0.0.1' }, vi.fn().mockResolvedValue(false))).rejects.toMatchObject({ code: 'captchaFailed' })
    await expect(verifyContactCaptcha('turnstile', 'good', { ip: '127.0.0.1' }, vi.fn().mockResolvedValue(true))).resolves.toBeUndefined()
  })

  it('uses only the configured contact recipient and falls back to account sender credentials', () => {
    expect(resolveContactMailConfig(
      { provider: '', from: '', to: 'care@example.com', resendApiKey: '', httpUrl: '', httpToken: '', plunkApiUrl: '', plunkApiKey: '' },
      { provider: 'plunk', from: 'OZERO <account@ozero.cc>', plunkApiUrl: 'https://mail-api.ozero.cc', plunkApiKey: 'sk_account-key' },
    )).toMatchObject({
      provider: 'plunk', from: 'OZERO <account@ozero.cc>', to: 'care@example.com',
      plunkApiUrl: 'https://mail-api.ozero.cc', plunkApiKey: 'sk_account-key',
    })
    expect(() => resolveContactMailConfig({ provider: 'resend', from: 'sender@example.com', to: '' }, { provider: 'resend', from: 'fallback@example.com', to: 'never@example.com', resendApiKey: 'key' } as never)).toThrow(ContactError)
  })

  it('renders every field safely and binds idempotency to request ID plus content', () => {
    const input = validateContactSubmission({ ...valid(), name: '<Ada>', subject: '<script>alert(1)</script>' })
    const first = buildContactMail(input, 'care@example.com')
    const same = buildContactMail(input, 'care@example.com')
    const changed = buildContactMail({ ...input, subject: 'Different subject' }, 'care@example.com')
    const refreshedChallenge = buildContactMail({ ...input, captchaToken: 'new-provider-token', company: '' }, 'care@example.com')
    expect(first).toMatchObject({ to: 'care@example.com', replyTo: 'shopper@example.com', attachments: [{ filename: 'photo.jpg', type: 'image/jpeg' }] })
    expect(first.text).toContain('OZERO-1001')
    expect(first.text).toContain('+1 415 555 0100')
    expect(first.text).toContain('photo.jpg')
    expect(first.html).not.toContain('<script>')
    expect(first.idempotencyKey).toBe(same.idempotencyKey)
    expect(first.idempotencyKey).toBe(refreshedChallenge.idempotencyKey)
    expect(first.idempotencyKey).not.toBe(changed.idempotencyKey)
    expect(first.idempotencyKey.length).toBeLessThan(100)
  })
})
