import { $fetch } from 'ofetch'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getGuestOrder } from '../../../services/api/guest-order'
import { server } from '../../msw/server'

describe('guest order browser API', () => {
  beforeEach(() => vi.stubGlobal('$fetch', $fetch.create({ baseURL: 'http://localhost:3000' })))
  afterEach(() => vi.unstubAllGlobals())
  it('sends credentials and the reserved CAPTCHA token only in the Shopify POST body', async () => {
    server.use(http.post('http://localhost:3000/api/shopify/orders/track', async ({ request }) => {
      expect(new URL(request.url).search).toBe('')
      expect(await request.json()).toEqual({ orderNumber: '#1001', email: 'guest@example.com', captchaToken: 'single-use-token' })
      return HttpResponse.json({ number: '#1001' })
    }))
    await expect(getGuestOrder({ orderNumber: '#1001', email: 'guest@example.com', captchaToken: 'single-use-token' })).resolves.toMatchObject({ number: '#1001' })
  })
  it('omits the CAPTCHA field for the provider-none flow', async () => {
    server.use(http.post('http://localhost:3000/api/shopify/orders/track', async ({ request }) => {
      expect(new URL(request.url).search).toBe('')
      expect(await request.json()).toEqual({ orderNumber: '#1001', email: 'guest@example.com' })
      return HttpResponse.json({ number: '#1001' })
    }))
    await expect(getGuestOrder({ orderNumber: '#1001', email: 'guest@example.com' })).resolves.toMatchObject({ number: '#1001' })
  })
  it('does not retry or fabricate an order when Shopify lookup fails', async () => {
    let attempts = 0
    server.use(http.post('http://localhost:3000/api/shopify/orders/track', () => { attempts++; return HttpResponse.json({}, { status: 503 }) }))
    await expect(getGuestOrder({ orderNumber: 'MOCK-SHIPPED', email: 'guest@example.com' })).rejects.toMatchObject({ statusCode: 503 })
    expect(attempts).toBe(1)
  })
})
