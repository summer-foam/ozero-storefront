import { $fetch } from 'ofetch'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendContactMessage } from '../../../services/api/contact'
import { server } from '../../msw/server'

describe('contact browser API', () => {
  beforeEach(() => vi.stubGlobal('$fetch', $fetch.create({ baseURL: 'http://localhost:3000' })))
  afterEach(() => vi.unstubAllGlobals())

  it('sends the verified token only in the contact POST body', async () => {
    server.use(http.post('http://localhost:3000/api/contact', async ({ request }) => {
      expect(new URL(request.url).search).toBe('')
      expect(await request.json()).toMatchObject({
        email: 'ada@example.com',
        captchaToken: 'single-use-token',
      })
      return HttpResponse.json({ ok: true, message: 'Accepted' })
    }))

    await expect(sendContactMessage({
      name: 'Ada',
      email: 'ada@example.com',
      category: 'order-support',
      subject: 'Order help',
      message: 'Please help me track my winter gloves.',
      requestId: 'contact-request-id',
      attachments: [],
      captchaToken: 'single-use-token',
    })).resolves.toEqual({ ok: true, message: 'Accepted' })
  })
})
