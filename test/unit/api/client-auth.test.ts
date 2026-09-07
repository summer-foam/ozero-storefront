import { beforeEach, describe, expect, it, vi } from 'vitest'

const nuxtMocks = vi.hoisted(() => ({
  createFetch: vi.fn(),
  tokenCookie: { value: '' as string | null },
  locale: { value: 'en' },
}))

vi.mock('#app', () => ({
  useRuntimeConfig: () => ({
    public: { apiBase: 'https://api.example.com' },
  }),
  useCookie: (key: string) => {
    if (key === 'ozero_auth_token') return nuxtMocks.tokenCookie
    return { value: null }
  },
  useNuxtApp: () => ({ $i18n: { locale: nuxtMocks.locale } }),
  createError: (input: { statusMessage: string, [key: string]: unknown }) => {
    const error = new Error(input.statusMessage)
    return Object.assign(error, input)
  },
}))

vi.stubGlobal('$fetch', {
  create: nuxtMocks.createFetch,
})

describe('createApiClient auth behavior', () => {
  beforeEach(() => {
    vi.resetModules()
    nuxtMocks.createFetch.mockReset()
    nuxtMocks.tokenCookie.value = null
    nuxtMocks.locale.value = 'en'
  })

  it('preserves base URL and Accept header while attaching bearer token from cookie', async () => {
    nuxtMocks.tokenCookie.value = 'token-1'

    const { createApiClient } = await import('../../../services/api/client')
    createApiClient()

    const config = nuxtMocks.createFetch.mock.calls[0]?.[0]
    const headers = new Headers()
    config.onRequest({ options: { headers } })

    expect(config.baseURL).toBe('https://api.example.com')
    expect(headers.get('Accept')).toBe('application/json')
    expect(headers.get('Authorization')).toBe('Bearer token-1')
    expect(headers.get('X-Ozero-Locale')).toBe('en')
  })

  it('reads the current locale for every request so Japanese calls reach the JPY market', async () => {
    const { createApiClient } = await import('../../../services/api/client')
    createApiClient()

    const config = nuxtMocks.createFetch.mock.calls[0]?.[0]
    const firstHeaders = new Headers()
    config.onRequest({ options: { headers: firstHeaders } })
    expect(firstHeaders.get('X-Ozero-Locale')).toBe('en')

    nuxtMocks.locale.value = 'ja'
    const secondHeaders = new Headers()
    config.onRequest({ options: { headers: secondHeaders } })
    expect(secondHeaders.get('X-Ozero-Locale')).toBe('ja')
  })

  it('clears token and throws a 401-style error when backend reports invalid login status in a 200 body', async () => {
    nuxtMocks.tokenCookie.value = 'token-1'

    const { createApiClient } = await import('../../../services/api/client')
    createApiClient()

    const config = nuxtMocks.createFetch.mock.calls[0]?.[0]

    expect(() => config.onResponse({
      response: {
        status: 200,
        _data: { message: 'Login status invalid' },
      },
    })).toThrow('Login status invalid')
    expect(nuxtMocks.tokenCookie.value).toBeNull()
  })
})

describe('auth api wrappers', () => {
  beforeEach(() => {
    vi.resetModules()
    nuxtMocks.createFetch.mockReset()
    nuxtMocks.tokenCookie.value = null
  })

  it('maps register msg responses without creating an empty auth session', async () => {
    const request = vi.fn().mockResolvedValue({ msg: 'Registered.' })
    nuxtMocks.createFetch.mockReturnValue(request)

    const { register } = await import('../../../services/api/auth')

    await expect(register({
      email: 'shopper@example.com',
      passWord: 'password-1',
      rePassWord: 'password-1',
      eventId: 5,
    })).resolves.toEqual({ message: 'Registered.' })

    expect(request).toHaveBeenCalledWith('/Account/Register', {
      method: 'POST',
      body: {
        email: 'shopper@example.com',
        passWord: 'password-1',
        rePassWord: 'password-1',
        eventId: 5,
      },
    })
  })
})
