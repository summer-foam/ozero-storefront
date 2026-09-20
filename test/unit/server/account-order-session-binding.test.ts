import { createEvent } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../../../server/api/shopify/account/orders/index.get'
import detailHandler from '../../../server/api/shopify/account/orders/[id].get'

const mocks = vi.hoisted(() => ({
  boundSession: vi.fn(),
  unboundSession: vi.fn(),
  listOrders: vi.fn(),
  readOrder: vi.fn(),
  enrich: vi.fn(),
}))

vi.mock('../../../server/utils/shopify/customer-session', () => ({
  privateCustomerResponse: vi.fn(),
  requireBoundCustomerSession: mocks.boundSession,
  requireCustomerSession: mocks.unboundSession,
  customerRouteError: (error: unknown) => { throw error },
}))
vi.mock('../../../services/shopify/customer-orders', () => ({ listCustomerOrders: mocks.listOrders, readCustomerOrder: mocks.readOrder }))
vi.mock('../../../server/utils/account-orders/runtime', () => ({ orderRuntime: () => ({ ledger: { list: vi.fn().mockResolvedValue([]) }, service: { reconcileOrder: vi.fn(), owned: vi.fn().mockRejectedValue(new Error('not configured')) }, config: {} }) }))
vi.mock('../../../server/utils/account-orders/ledger', () => ({ publicOrderRequest: vi.fn() }))
vi.mock('../../../server/utils/account-orders/eligibility', () => ({ automaticCancellation: () => false }))
vi.mock('../../../server/utils/shopify/admin', () => ({ createShopifyAdminClient: () => ({}) }))
vi.mock('../../../server/utils/seventeen-track/runtime', () => ({ enrichOrderShipments: mocks.enrich }))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => ({ accountOrdersManualFulfillmentVerified: false }) }))

function event(sessionKey?: string) {
  return createEvent({ headers: sessionKey ? { 'x-ozero-session': sessionKey } : {} } as Parameters<typeof createEvent>[0], {} as Parameters<typeof createEvent>[1])
}

function detailEvent(sessionKey?: string) {
  const request = event(sessionKey)
  request.context.params = { id: encodeURIComponent('gid://shopify/Order/1') }
  return request
}

describe('account order route session binding', () => {
  beforeEach(() => vi.resetAllMocks())

  it.each([undefined, 'stale-account'])('rejects missing or stale binding %s before querying Shopify', async key => {
    mocks.boundSession.mockRejectedValue(Object.assign(new Error('Your account changed.'), { statusCode: 409 }))
    await expect(handler(event(key))).rejects.toMatchObject({ statusCode: 409 })
    expect(mocks.listOrders).not.toHaveBeenCalled()
    expect(mocks.unboundSession).not.toHaveBeenCalled()
  })

  it('queries Shopify with the access token from a matching bound session', async () => {
    mocks.boundSession.mockResolvedValue({ accessToken: 'bound-access', sessionKey: 'current-account' })
    mocks.listOrders.mockResolvedValue({ orders: [], pageInfo: { hasNextPage: false, endCursor: null } })
    await expect(handler(event('current-account'))).resolves.toMatchObject({ orders: [] })
    expect(mocks.listOrders).toHaveBeenCalledWith('bound-access', undefined)
    expect(mocks.unboundSession).not.toHaveBeenCalled()
  })

  it('binds detail reads before loading the requested customer order', async () => {
    mocks.boundSession.mockResolvedValue({ accessToken: 'bound-access', sessionKey: 'current-account', user: { id: 'gid://shopify/Customer/1' } })
    mocks.readOrder.mockResolvedValue({ id: 'gid://shopify/Order/1', actions: {}, fulfillments: [], shippingAddress: { zip: '100-0001', countryCode: 'JP', phone: '+81 90 1234 5678' } })
    await detailHandler(detailEvent('current-account'))
    expect(mocks.enrich).toHaveBeenCalledWith([], undefined, undefined, { postalCode: '100-0001', countryCode: 'JP', phoneLast4: '5678' })
    expect(mocks.readOrder.mock.invocationCallOrder[0]).toBeLessThan(mocks.enrich.mock.invocationCallOrder[0]!)
    expect(mocks.readOrder).toHaveBeenCalledWith('bound-access', 'gid://shopify/Customer/1', 'gid://shopify/Order/1')
    expect(mocks.unboundSession).not.toHaveBeenCalled()
  })
})
