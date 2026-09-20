// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { RouteLocationNormalized } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import accountGuard from '~~/app/middleware/shopify-account.global'

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), navigate: vi.fn() }))
mockNuxtImport('useRequestFetch', () => () => mocks.fetch)
mockNuxtImport('navigateTo', () => mocks.navigate)

function visit(fullPath: string) {
  const to = { path: fullPath.split(/[?#]/)[0], fullPath } as RouteLocationNormalized
  return accountGuard(to, {} as RouteLocationNormalized)
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.fetch.mockResolvedValue({ user: null, sessionKey: null })
  mocks.navigate.mockImplementation(to => to)
})

describe('account route authentication', () => {
  it.each([
    '/account', '/account/', '/account/orders', '/account/settings',
    '/account/address-book', '/account/favorites', '/account/history',
    '/account/reviews', '/account/restock', '/account/requests',
    '/account/orders/gid%3A%2F%2Fshopify%2FOrder%2F1',
    '/ja/account', '/ja/account/orders?after=cursor#details', '/ko/account/settings',
  ])('sends guests to login before rendering %s and preserves the return path', async (path) => {
    const prefix = path.startsWith('/ja/') ? '/ja' : path.startsWith('/ko/') ? '/ko' : ''
    expect(await visit(path)).toEqual({ path: `${prefix}/login`, query: { redirect: path } })
    expect(mocks.fetch).toHaveBeenCalledWith('/api/shopify/auth/session', { retry: 0 })
    expect(mocks.navigate).toHaveBeenCalledWith(
      { path: `${prefix}/login`, query: { redirect: path } }, { replace: true },
    )
  })

  it.each(['/account', '/ja/account/', '/ko/account'])('sends authenticated users at %s to orders', async (path) => {
    mocks.fetch.mockResolvedValue({ user: { id: 'gid://shopify/Customer/1', email: 'buyer@example.com' }, sessionKey: 'binding' })
    const prefix = path.startsWith('/ja/') ? '/ja' : path.startsWith('/ko/') ? '/ko' : ''
    expect(await visit(path)).toBe(`${prefix}/account/orders`)
  })

  it('allows signed-in users to open a deep link without redirecting', async () => {
    mocks.fetch.mockResolvedValue({ user: { id: 'gid://shopify/Customer/1', email: 'buyer@example.com' }, sessionKey: 'binding' })
    expect(await visit('/ja/account/orders?after=cursor')).toBeUndefined()
    expect(mocks.navigate).not.toHaveBeenCalled()
  })

  it('rechecks the session on the next navigation after it expires', async () => {
    mocks.fetch.mockResolvedValueOnce({ user: { id: 'gid://shopify/Customer/1', email: 'buyer@example.com' }, sessionKey: 'binding' })
    await visit('/account/orders')
    expect(await visit('/account/settings')).toEqual({ path: '/login', query: { redirect: '/account/settings' } })
  })

  it('blocks an account page when session verification fails', async () => {
    mocks.fetch.mockRejectedValue(new Error('Session service unavailable'))
    await expect(visit('/account/orders')).rejects.toMatchObject({ statusCode: 503 })
    expect(mocks.navigate).not.toHaveBeenCalled()
  })

  it('redirects an explicitly expired session to login', async () => {
    mocks.fetch.mockRejectedValue({ statusCode: 401 })
    expect(await visit('/account/orders')).toEqual({ path: '/login', query: { redirect: '/account/orders' } })
  })

  it.each(['/', '/login', '/ja/login', '/register', '/product/gloves', '/accounting', '/shopify/account-requests'])('does not check sessions for public or separate routes: %s', async (path) => {
    expect(await visit(path)).toBeUndefined()
    expect(mocks.fetch).not.toHaveBeenCalled()
    expect(mocks.navigate).not.toHaveBeenCalled()
  })
})
