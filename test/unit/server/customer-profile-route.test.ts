import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'
import route from '~~/server/api/shopify/auth/profile.get'
const mocks = vi.hoisted(() => ({ session: vi.fn(), profileUrl: vi.fn(), private: vi.fn(), query: { locale: 'ja' } }))
vi.mock('h3', async original => ({ ...await original<typeof import('h3')>(), getQuery: () => mocks.query, sendRedirect: (_event: unknown, location: string, status: number) => ({ location, status }) }))
vi.mock('~~/server/utils/shopify/customer-session', () => ({ privateCustomerResponse: mocks.private, getCustomerSession: mocks.session, customerConfig: () => ({ storeDomain: 'ozero-store.myshopify.com' }), customerRouteError: (error: unknown) => { throw error } }))
vi.mock('~~/server/utils/shopify/customer-profile-link', () => ({ getHostedCustomerProfileUrl: mocks.profileUrl }))
beforeEach(() => { vi.clearAllMocks(); mocks.session.mockResolvedValue({ user: { id: '1' } }); mocks.profileUrl.mockResolvedValue('https://shopify.com/1/account/profile?locale=ja') })
describe('native profile route', () => {
  it('requires local login and preserves the settings return path', async () => {
    mocks.session.mockResolvedValue(null)
    expect(await route({} as H3Event)).toEqual({ location: '/ja/login?redirect=%2Fja%2Faccount%2Fsettings', status: 302 })
    expect(mocks.profileUrl).not.toHaveBeenCalled()
    expect(mocks.private).toHaveBeenCalled()
  })
  it('redirects authenticated customers to the discovered profile', async () => {
    expect(await route({} as H3Event)).toEqual({ location: 'https://shopify.com/1/account/profile?locale=ja', status: 302 })
    expect(mocks.profileUrl).toHaveBeenCalledWith('ozero-store.myshopify.com', 'ja')
  })
})
