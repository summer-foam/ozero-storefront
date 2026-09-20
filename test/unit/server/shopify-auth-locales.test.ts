import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'
import loginRoute from '../../../server/api/shopify/auth/login.get'
import accountRoute from '../../../server/api/shopify/auth/account.get'
import logoutRoute from '../../../server/api/shopify/auth/logout.post'
import callbackRoute from '../../../server/api/shopify/auth/callback.get'
import { createAuthTransaction } from '../../../server/utils/shopify/customer-auth'

const state = vi.hoisted(() => ({
  query: {} as Record<string, unknown>, record: null as unknown,
  private: vi.fn(), origin: vi.fn(), clear: vi.fn(), remove: vi.fn(),
  discovery: vi.fn(), exchange: vi.fn(), setCookie: vi.fn(),
}))
vi.mock('h3', async original => ({
  ...await original<typeof import('h3')>(),
  getQuery: () => state.query,
  getCookie: () => 'opaque-cookie',
  sendRedirect: (_event: unknown, location: string, status = 302) => ({ location, status }),
}))
vi.mock('../../../services/shopify/customer', () => ({ createCustomerClient: () => ({ discovery: state.discovery, exchange: state.exchange }) }))
vi.mock('../../../server/utils/account-email/revocation', () => ({ isCustomerSessionRevoked: async () => false }))
vi.mock('../../../server/utils/shopify/customer-session', () => ({
  privateCustomerResponse: state.private, assertCustomerOrigin: state.origin,
  clearCustomerCookie: state.clear, setCustomerCookie: state.setCookie,
  CUSTOMER_COOKIE: 'customer', TRANSACTION_COOKIE: 'transaction', LOGOUT_LOCALE_COOKIE: 'logout-locale',
  customerConfig: () => ({ siteOrigin: 'https://shop.test' }),
  customerStorage: () => ({ read: async () => state.record, remove: state.remove, write: async () => 'new-cookie' }),
  withCustomerLock: (_id: string, run: () => unknown) => run(),
  customerRouteError: (error: unknown) => { throw error },
}))
const event = {} as H3Event
beforeEach(() => {
  vi.resetAllMocks()
  state.query = {}; state.record = null
  state.discovery.mockResolvedValue({ end_session_endpoint: 'https://shopify.com/logout' })
})

describe('customer route locale continuity', () => {
  it.each(['en', 'ja', 'ko'])('uses %s for login and account redirects', async locale => {
    const prefix = locale === 'en' ? '' : `/${locale}`
    state.query = { redirect: `${prefix}/account/settings?source=email#email`, locale }
    expect(await loginRoute(event)).toEqual({ location: `${prefix}/login?redirect=${encodeURIComponent(String(state.query.redirect))}`, status: 302 })
    expect(await accountRoute(event)).toEqual({ location: `${prefix}/account/orders`, status: 302 })
  })
  it.each([['en', '/'], ['ja', '/ja'], ['ko', '/ko']])('returns JSON for %s logout without following Shopify in fetch', async (locale, home) => {
    const destination = `https://shop.test${home}`
    state.query = { locale }
    expect(await logoutRoute(event)).toEqual({ url: destination })
    state.record = { idToken: 'test-token' }
    const response = await logoutRoute(event) as unknown as { url: string }
    expect(new URL(response.url).searchParams.get('post_logout_redirect_uri')).toBe('https://shop.test/login?logged_out=1')
    expect(new URL(response.url).searchParams.get('id_token_hint')).toBe('test-token')
    expect(state.setCookie).toHaveBeenCalledWith(event, 'logout-locale', locale, 300)
    expect(state.origin).toHaveBeenCalled()
    expect(state.clear).toHaveBeenCalledWith(event, 'customer')
    expect(state.clear).toHaveBeenCalledWith(event, 'transaction')
    expect(state.remove).toHaveBeenCalledWith('opaque-cookie')
  })
  it('ignores untrusted locale destinations and enforces logout origin checks', async () => {
    state.query = { locale: '//evil.test', redirect: 'https://evil.test' }
    expect(await accountRoute(event)).toEqual({ location: '/account/orders', status: 302 })
    expect(await logoutRoute(event)).toEqual({ url: 'https://shop.test/' })
    state.remove.mockClear(); state.clear.mockClear(); state.setCookie.mockClear()
    state.origin.mockImplementation(() => { throw new Error('Invalid origin') })
    await expect(logoutRoute(event)).rejects.toThrow('Invalid origin')
    expect(state.remove).not.toHaveBeenCalled()
    expect(state.clear).not.toHaveBeenCalled()
    expect(state.setCookie).not.toHaveBeenCalled()
  })
  it('returns home after revoking the local session when Shopify discovery fails', async () => {
    state.query = { locale: 'ja' }
    state.record = { idToken: 'test-token' }
    state.discovery.mockRejectedValue(new Error('Unavailable'))
    expect(await logoutRoute(event)).toEqual({ url: 'https://shop.test/ja' })
    expect(state.remove).toHaveBeenCalledWith('opaque-cookie')
    expect(state.clear).toHaveBeenCalledWith(event, 'customer')
  })
  it('returns a cancelled Korean sign-in to Korean login only after validating state', async () => {
    const tx = createAuthTransaction('/ko/account/favorites')
    state.record = tx
    state.query = { state: tx.state, error: 'access_denied' }
    expect(await callbackRoute(event)).toEqual({ location: '/ko/login?error=signin&redirect=%2Fko%2Faccount%2Ffavorites', status: 303 })
    state.query.state = 'forged'
    expect(await callbackRoute(event)).toEqual({ location: '/login?error=signin&redirect=%2Faccount%2Ffavorites', status: 303 })
    expect(state.exchange).not.toHaveBeenCalled()
  })
  it.each([undefined, false, true])('sets callback cookie persistence from the stored choice %s', async rememberMe => {
    const tx = { ...createAuthTransaction('/ja/account/settings'), rememberMe }
    state.record = tx
    // Query parameters must not override the private transaction's choice.
    state.query = { state: tx.state, code: 'code', rememberMe: String(!rememberMe) }
    state.exchange.mockResolvedValue({ expiresAt: Date.now() + 604800000 })
    expect(await callbackRoute(event)).toEqual({ location: '/ja/account/settings', status: 303 })
    expect(state.setCookie).toHaveBeenCalledWith(event, 'customer', 'new-cookie', rememberMe === true ? 604800 : undefined)
  })

})
