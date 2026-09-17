import { effectScope } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { useContactForm } from '../../../composables/useContactForm'
import type { ContactSubmission, ContactSubmitResponse } from '../../../types/contact'

const valid = { name: 'Ada', email: 'ada@example.com', phone: '+1 555 0100', category: 'order-support', subject: 'My order', message: 'Please help me track my winter gloves.', orderNumber: '#1001', company: '' }

describe('contact submission state', () => {
  it('blocks Turnstile submissions until a verified token exists', async () => {
    const send = vi.fn<(body: ContactSubmission) => Promise<ContactSubmitResponse>>()
      .mockResolvedValue({ ok: true, message: 'Accepted' })
    const scope = effectScope()
    const contact = scope.run(() => useContactForm(() => 'en', send, () => 'turnstile'))!
    Object.assign(contact.form, valid)

    await contact.submitContact()

    expect(send).not.toHaveBeenCalled()
    expect(contact.submitError.value).toBe('captchaRequired')
    expect(contact.captchaReset.value).toBe(0)
    scope.stop()
  })

  it('preserves provider-none submissions without adding an empty CAPTCHA token', async () => {
    const submitted: ContactSubmission[] = []
    const scope = effectScope()
    const contact = scope.run(() => useContactForm(() => 'en', async body => {
      submitted.push(body)
      return { ok: true, message: 'Accepted' }
    }, () => 'none'))!
    Object.assign(contact.form, valid)

    await contact.submitContact()

    expect(submitted).toHaveLength(1)
    expect(submitted[0]).not.toHaveProperty('captchaToken')
    scope.stop()
  })

  it('consumes and resets every verified token after success or failure', async () => {
    const send = vi.fn<(body: ContactSubmission) => Promise<ContactSubmitResponse>>()
      .mockRejectedValueOnce({ data: { data: { code: 'unavailable' } } })
      .mockResolvedValueOnce({ ok: true, message: 'Accepted' })
    const scope = effectScope()
    const contact = scope.run(() => useContactForm(() => 'en', send, () => 'turnstile'))!
    Object.assign(contact.form, valid)
    contact.captchaToken.value = 'failed-attempt-token'

    await contact.submitContact()

    expect(send.mock.calls[0]?.[0]).toMatchObject({ captchaToken: 'failed-attempt-token' })
    expect(contact.captchaToken.value).toBe('')
    expect(contact.captchaReset.value).toBe(1)

    contact.captchaToken.value = 'successful-attempt-token'
    await contact.submitContact()

    expect(send.mock.calls[1]?.[0]).toMatchObject({ captchaToken: 'successful-attempt-token' })
    expect(contact.captchaToken.value).toBe('')
    expect(contact.captchaReset.value).toBe(2)
    scope.stop()
  })

  it('submits the current Korean locale', async () => {
    const submitted: ContactSubmission[] = []
    const scope = effectScope()
    const contact = scope.run(() => useContactForm(() => 'ko', async body => {
      submitted.push(body)
      return { ok: true, message: 'Accepted' }
    }))!
    Object.assign(contact.form, valid)
    await contact.submitContact()
    expect(submitted[0]?.locale).toBe('ko')
    scope.stop()
  })
  it('includes image bytes in the request and preserves images after a failed send', async () => {
    const submitted: ContactSubmission[] = []
    const scope = effectScope()
    const contact = scope.run(() => useContactForm(() => 'en', async body => {
      submitted.push(body)
      throw { data: { data: { code: 'unavailable' } } }
    }))!
    Object.assign(contact.form, valid)
    await contact.uploads.addFiles([new File([new Uint8Array([255, 216, 255, 224])], 'product.jpg', { type: 'image/jpeg' })])
    await contact.submitContact()
    expect(submitted[0]!.attachments).toEqual([{ filename: 'product.jpg', type: 'image/jpeg', content: '/9j/4A==' }])
    expect(contact.uploads.images.value).toHaveLength(1)
    expect(contact.submitError.value).toBe('unavailable')
    scope.stop()
  })

  it('validates locally before sending, preserves failed details and reuses the id on retry', async () => {
    const submitted: ContactSubmission[] = []
    let fail = true
    const scope = effectScope()
    const contact = scope.run(() => useContactForm(() => 'ja', async body => {
      submitted.push(body)
      if (fail) throw { data: { data: { code: 'sendFailed' } } }
      return { ok: true, message: 'Accepted' }
    }))!
    await contact.submitContact()
    expect(contact.errors.value).toHaveProperty('name')
    expect(submitted).toEqual([])
    Object.assign(contact.form, valid)
    contact.captchaToken.value = 'one-use-token'
    await contact.submitContact()
    expect(contact.form.message).toBe(valid.message)
    expect(contact.submitError.value).toBe('sendFailed')
    expect(contact.captchaToken.value).toBe('')
    expect(contact.captchaReset.value).toBe(1)
    expect(submitted[0]).toMatchObject({ ...valid, locale: 'ja', captchaToken: 'one-use-token', attachments: [] })
    fail = false
    await contact.submitContact()
    expect(submitted[1]!.requestId).toBe(submitted[0]!.requestId)
    expect(contact.sent.value).toBe(true)
    expect(contact.form.message).toBe('')
    scope.stop()
  })

  it('prevents concurrent submissions and renews the id when the message changes', async () => {
    let finish!: (value: ContactSubmitResponse) => void
    const send = vi.fn<(body: ContactSubmission) => Promise<ContactSubmitResponse>>(() => new Promise(resolve => { finish = resolve }))
    const scope = effectScope()
    const contact = scope.run(() => useContactForm(() => 'en', send))!
    Object.assign(contact.form, valid)
    const first = contact.submitContact()
    await Promise.resolve()
    await contact.submitContact()
    expect(send).toHaveBeenCalledTimes(1)
    finish({ ok: true, message: 'Accepted' })
    await first
    Object.assign(contact.form, { ...valid, message: 'This is a different request about sizing.' })
    const second = contact.submitContact()
    await Promise.resolve()
    expect(send.mock.calls[1]![0].requestId).not.toBe(send.mock.calls[0]![0].requestId)
    finish({ ok: true, message: 'Accepted' })
    await second
    scope.stop()
  })
})
