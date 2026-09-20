import { $fetch } from 'ofetch'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { beginShopifySignIn } from '../../../services/api/shopify-auth'
import { server } from '../../msw/server'

describe('Shopify auth api', () => {
  beforeEach(() => {
    vi.stubGlobal('$fetch', $fetch.create({ baseURL: 'http://localhost:3000' }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('sends the login challenge token only in the JSON POST body', async () => {
    server.use(http.post('http://localhost:3000/api/shopify/auth/login', async ({ request }) => {
      expect(new URL(request.url).search).toBe('')
      expect(await request.json()).toEqual({
        email: 'buyer@example.com',
        redirect: '/account/orders',
        captchaToken: 'login-token',
        rememberMe: false,
      })
      return HttpResponse.json({ url: 'https://shopify.com/oauth/authorize' })
    }))

    await expect(beginShopifySignIn('buyer@example.com', '/account/orders', 'login-token')).resolves.toEqual({
      url: 'https://shopify.com/oauth/authorize',
    })
  })

  it('omits captchaToken for provider-none callers', async () => {
    server.use(http.post('http://localhost:3000/api/shopify/auth/login', async ({ request }) => {
      expect(await request.json()).toEqual({ email: 'buyer@example.com', redirect: '/account/orders', rememberMe: false })
      return HttpResponse.json({ url: 'https://shopify.com/oauth/authorize' })
    }))

    await expect(beginShopifySignIn('buyer@example.com', '/account/orders')).resolves.toMatchObject({
      url: 'https://shopify.com/oauth/authorize',
    })
  })
  it('sends explicit persistence only in the POST body', async () => {
    server.use(http.post('http://localhost:3000/api/shopify/auth/login', async ({ request }) => {
      expect(new URL(request.url).search).toBe('')
      expect(await request.json()).toEqual({ email: 'buyer@example.com', redirect: '/account/orders', rememberMe: true })
      return HttpResponse.json({ url: 'https://shopify.com/oauth/authorize' })
    }))
    await beginShopifySignIn('buyer@example.com', '/account/orders', undefined, true)
  })

})
