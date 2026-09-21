import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'
import startRoute from '../../../server/api/shopify/account/email/start.post'
import verifyRoute from '../../../server/api/shopify/account/email/verify.post'

const mocks = vi.hoisted(() => ({ private: vi.fn(), origin: vi.fn(), session: vi.fn(), error: vi.fn((error: unknown) => { throw error }), body: vi.fn(), start: vi.fn(), verify: vi.fn(), clear: vi.fn() }))
vi.mock('h3', async importOriginal => ({ ...await importOriginal<typeof import('h3')>(), readBody: mocks.body }))
vi.mock('../../../server/utils/shopify/customer-session', () => ({ privateCustomerResponse: mocks.private, assertCustomerOrigin: mocks.origin, requireWishlistSession: mocks.session, customerRouteError: mocks.error, clearCustomerCookie: mocks.clear, CUSTOMER_COOKIE: 'customer' }))
vi.mock('../../../server/utils/account-email/runtime', () => ({ accountEmailService: () => ({ start: mocks.start, verify: mocks.verify }) }))

const event = {} as H3Event
beforeEach(() => { vi.resetAllMocks(); mocks.error.mockImplementation((error: unknown) => { throw error }); mocks.session.mockResolvedValue({ sessionKey: 'bound' }); mocks.body.mockResolvedValue({ requestId: 'request' }) })
describe('private email route boundaries', () => {
  it.each([startRoute, verifyRoute])('checks origin and no-store even when rejecting cross-site requests', async route => {
    mocks.origin.mockImplementation(() => { throw new Error('bad origin') })
    await expect(route(event)).rejects.toThrow('bad origin')
    expect(mocks.private).toHaveBeenCalledWith(event); expect(mocks.session).not.toHaveBeenCalled(); expect(mocks.start).not.toHaveBeenCalled(); expect(mocks.verify).not.toHaveBeenCalled()
  })
  it.each([startRoute, verifyRoute])('requires the session-binding header before reading input or performing work', async route => {
    mocks.session.mockRejectedValue({ statusCode: 409 })
    await expect(route(event)).rejects.toMatchObject({ statusCode: 409 })
    expect(mocks.body).not.toHaveBeenCalled(); expect(mocks.start).not.toHaveBeenCalled(); expect(mocks.verify).not.toHaveBeenCalled()
  })
  it.each([startRoute, verifyRoute])('retires OTP endpoints without reading codes, sending mail or mutating customers', async route => {
    await expect(route(event)).rejects.toMatchObject({ statusCode: 410 })
    expect(mocks.body).not.toHaveBeenCalled()
    expect(mocks.start).not.toHaveBeenCalled()
    expect(mocks.verify).not.toHaveBeenCalled()
    expect(mocks.clear).not.toHaveBeenCalled()
  })
})
