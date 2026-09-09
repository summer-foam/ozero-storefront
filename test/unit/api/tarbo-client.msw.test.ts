import { $fetch as ofetch } from 'ofetch'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { login, verifyToken } from '../../../services/api/auth'
import { createApiClient } from '../../../services/api/client'
import { subscribeNewsletter } from '../../../services/api/newsletter'
import { getProductDetail, getProductVideos } from '../../../services/api/product'
import { getProductReviews } from '../../../services/api/review'
import { TARBO_API_BASE } from '../../msw/constants'
import { server } from '../../msw/server'

const nuxtState = vi.hoisted(() => ({
  publicConfig: {
    apiBase: '',
    useMock: false,
  },
  tokenCookie: { value: null as string | null },
}))

vi.mock('#app', () => ({
  useNuxtApp: () => ({ $i18n: { locale: 'en' } }),
  useRuntimeConfig: () => ({ public: nuxtState.publicConfig }),
  useCookie: () => nuxtState.tokenCookie,
  createError: (input: { statusCode: number; statusMessage: string }) => {
    return Object.assign(new Error(input.statusMessage), input)
  },
}))

vi.mock('#app/nuxt', () => ({
  useRuntimeConfig: () => ({ public: nuxtState.publicConfig }),
}))

describe('Tarbo API contracts through MSW', () => {
  beforeEach(() => {
    nuxtState.publicConfig.apiBase = TARBO_API_BASE
    nuxtState.publicConfig.useMock = false
    nuxtState.tokenCookie.value = null
    vi.stubGlobal('$fetch', ofetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('sends the production login request and maps the Tarbo response', async () => {
    await expect(login({
      email: 'shopper@example.com',
      password: 'password-1',
    })).resolves.toEqual({
      token: 'tarbo-session-token',
      user: {
        id: '1150',
        email: 'shopper@example.com',
      },
    })
  })

  it('sends the verification query and bearer token and unwraps the response', async () => {
    nuxtState.tokenCookie.value = 'cookie-token'

    await expect(verifyToken('request-token')).resolves.toEqual({
      token: 'request-token',
      user: {
        id: '1150',
        email: 'shopper@example.com',
      },
    })
  })

  it('sends the newsletter email as a POST query without a JSON body', async () => {
    await expect(subscribeNewsletter('shopper@example.com')).resolves.toEqual({
      message: 'Subscribed.',
    })
  })

  it('uses the production review request when the local mock flag is disabled', async () => {
    const response = await getProductReviews({
      productId: 101,
      pageIndex: 0,
      pageSize: 2,
    })

    expect(response).toMatchObject({
      avgRatings: '5.0',
      reviewCount: 1,
      pageCount: 1,
      totalCount: 1,
      reviewResponses: [
        expect.objectContaining({ productId: 101, ratings: 5 }),
      ],
    })
  })

  it('sends the PDP keyName query and video pagination body', async () => {
    await expect(getProductDetail({ keyName: 'winter-glove' })).resolves.toMatchObject({
      id: 101,
      keyName: 'winter-glove',
    })

    await expect(getProductVideos({ productId: 101, pageIndex: 1, pageSize: 6 })).resolves.toEqual({
      videoVMs: [{ id: 7001, productId: 101, url: 'https://cdn.example.com/glove.mp4' }],
      pageCount: 1,
      totalCount: 1,
    })
  })

  it('normalizes a successful newsletter response without a message', async () => {
    server.use(
      http.post(`${TARBO_API_BASE}/Home/Subscribe`, () => HttpResponse.json({})),
    )

    await expect(subscribeNewsletter('shopper@example.com')).resolves.toEqual({
      message: 'Thanks for signing up.',
    })
  })

  it.each([
    { status: 400, message: 'Invalid account or password.' },
    { status: 500, message: 'Tarbo is temporarily unavailable.' },
  ])('preserves an HTTP $status error response', async ({ status, message }) => {
    server.use(
      http.post(`${TARBO_API_BASE}/account/login`, () => {
        return HttpResponse.json({ message }, { status })
      }),
    )

    await expect(login({
      email: 'shopper@example.com',
      password: 'password-1',
    })).rejects.toMatchObject({
      statusCode: status,
      data: { message },
    })
  })

  it('propagates a network-level failure', async () => {
    server.use(
      http.post(`${TARBO_API_BASE}/account/login`, () => HttpResponse.error()),
    )

    await expect(login({
      email: 'shopper@example.com',
      password: 'password-1',
    })).rejects.toThrow(/failed to fetch/i)
  })

  it('clears the auth cookie and raises a 401 for Tarbo login invalid responses', async () => {
    nuxtState.tokenCookie.value = 'expired-token'
    server.use(
      http.get(`${TARBO_API_BASE}/Account/VerifyToken`, () => {
        return HttpResponse.json({ message: 'Login status invalid' })
      }),
    )

    await expect(verifyToken('request-token')).rejects.toMatchObject({
      statusCode: 401,
      statusMessage: 'Login status invalid',
    })
    expect(nuxtState.tokenCookie.value).toBeNull()
  })

  it('rejects unregistered Tarbo requests instead of reaching the network', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const client = createApiClient()

    await expect(client('/NotConfigured', {
      method: 'POST',
      body: { probe: true },
    })).rejects.toThrow(/Cannot bypass a request/)
  })
})
