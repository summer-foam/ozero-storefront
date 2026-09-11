import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'
import { CustomerAuthError } from '../../../server/utils/shopify/customer-auth'
import handler from '../../../server/api/shopify/merchant/requests/index.get'

const mocks = vi.hoisted(() => ({ owned: vi.fn(), list: vi.fn(), requireMerchant: vi.fn() }))
vi.mock('~~/server/utils/shopify/merchant-auth', () => ({ requireMerchantClient: mocks.requireMerchant }))
vi.mock('~~/server/utils/shopify/customer-session', () => ({ privateCustomerResponse: vi.fn(), customerRouteError: (error: unknown) => { throw error } }))
vi.mock('~~/server/utils/account-orders/runtime', () => ({ orderRuntime: () => ({ ledger: { list: mocks.list }, service: { owned: mocks.owned }, config: { storeDomain: 'test.myshopify.com' } }) }))

const event = { node: { req: { url: '/', headers: {} } } } as H3Event
describe('merchant order request visibility', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.requireMerchant.mockResolvedValue({ request: vi.fn() })
    mocks.list.mockResolvedValue([{ id: 'request_123456789', orderId: 'gid://shopify/Order/1', customerId: 'gid://shopify/Customer/1' }])
  })
  it('omits explicitly inaccessible orders', async () => {
    mocks.owned.mockRejectedValue(new CustomerAuthError(404, 'Order not found.'))
    expect((await handler(event)).requests).toEqual([])
  })
  it.each([401, 502])('surfaces %s instead of claiming the merchant has no requests', async status => {
    mocks.owned.mockRejectedValue(new CustomerAuthError(status, 'Shopify unavailable.'))
    await expect(handler(event)).rejects.toMatchObject({ statusCode: status })
  })
  it('surfaces unknown upstream failures', async () => {
    mocks.owned.mockRejectedValue(new Error('upstream timeout'))
    await expect(handler(event)).rejects.toThrow('upstream timeout')
  })
})
