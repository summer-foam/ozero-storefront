import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CustomerOrderDTO } from '../../../services/adapters/customer-order.adapter'

const request = vi.hoisted(() => vi.fn())
vi.mock('../../../services/shopify/customer-account', () => ({ requestCustomerAccount: request }))
vi.mock('../../../server/utils/shopify/customer-session', () => ({
  customerConfig: () => ({ storeDomain: 'shop.example.com', checkoutAllowedHosts: 'checkout.example.net' }),
}))

import { readCustomerOrder } from '../../../services/shopify/customer-orders'

function dto(): CustomerOrderDTO {
  return {
    id: 'gid://shopify/Order/1', name: '#1001', createdAt: '2026-09-10T00:00:00Z', cancelledAt: null,
    customer: { id: 'gid://shopify/Customer/1' }, financialStatus: 'PENDING', fulfillmentStatus: 'UNFULFILLED',
    totalPrice: { amount: '24.00', currencyCode: 'USD' }, statusPageUrl: 'https://shop.example.com/orders/1',
    paymentInformation: { paymentCollectionUrl: 'https://checkout.example.net/pay/1' }, shippingAddress: null,
    lineItems: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
    fulfillments: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
    returns: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } }, refunds: [],
  }
}

describe('Customer Account order reads', () => {
  beforeEach(() => request.mockReset())

  it('rejects a response whose order ID does not equal the requested ID', async () => {
    request.mockResolvedValue({ order: { ...dto(), id: 'gid://shopify/Order/2' } })
    await expect(readCustomerOrder('access', 'gid://shopify/Customer/1', 'gid://shopify/Order/1')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('rejects an order owned by another authenticated customer', async () => {
    request.mockResolvedValue({ order: { ...dto(), customer: { id: 'gid://shopify/Customer/2' } } })
    await expect(readCustomerOrder('access', 'gid://shopify/Customer/1', 'gid://shopify/Order/1')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('returns only configured-host status and payment links', async () => {
    request.mockResolvedValue({ order: dto() })
    await expect(readCustomerOrder('access', 'gid://shopify/Customer/1', 'gid://shopify/Order/1')).resolves.toMatchObject({
      statusPageUrl: 'https://shop.example.com/orders/1', paymentUrl: 'https://checkout.example.net/pay/1', paymentStatus: 'PENDING',
    })
  })
})
