import { $fetch } from 'ofetch'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { subscribeNewsletter } from '../../../services/api/newsletter'
import { server } from '../../msw/server'

describe('newsletter api', () => {
  beforeEach(() => {
    vi.stubGlobal('$fetch', $fetch.create({ baseURL: 'http://localhost:3000' }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('sends email and explicit consent in a same-site JSON POST', async () => {
    server.use(http.post('http://localhost:3000/api/shopify/newsletter', async ({ request }) => {
      expect(new URL(request.url).search).toBe('')
      expect(await request.json()).toEqual({ email: 'shopper@example.com', consent: true })
      return HttpResponse.json({ message: 'Subscribed.' })
    }))

    await expect(subscribeNewsletter('shopper@example.com')).resolves.toEqual({
      message: 'Subscribed.',
    })

  })

  it('propagates failure instead of claiming subscription succeeded', async () => {
    server.use(http.post('http://localhost:3000/api/shopify/newsletter', () => HttpResponse.json({}, { status: 503 })))
    await expect(subscribeNewsletter('shopper@example.com')).rejects.toMatchObject({ statusCode: 503 })
  })
})
