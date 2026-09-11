import { describe, expect, it } from 'vitest'
import { mapCustomerOrder, type CustomerOrderDTO } from '../../../services/adapters/customer-order.adapter'

function dto(financialStatus: string | null = 'PENDING'): CustomerOrderDTO {
  return {
    id: 'gid://shopify/Order/1',
    name: '#1001',
    createdAt: '2026-09-10T00:00:00Z',
    cancelledAt: null,
    customer: { id: 'gid://shopify/Customer/1' },
    financialStatus,
    fulfillmentStatus: 'UNFULFILLED',
    totalPrice: { amount: '24.00', currencyCode: 'USD' },
    statusPageUrl: 'https://shop.example.com/orders/status/1',
    paymentInformation: { paymentCollectionUrl: 'https://checkout.example.net/pay/1' },
    shippingAddress: null,
    lineItems: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
    fulfillments: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
    returns: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
    refunds: [],
  }
}

const trustedLinks = (value: unknown) => {
  try {
    const url = new URL(String(value))
    return url.protocol === 'https:' && ['shop.example.com', 'checkout.example.net'].includes(url.hostname) ? url.href : null
  } catch { return null }
}

describe('customer order payment truth', () => {
  it.each(['PAID', 'AUTHORIZED', 'PENDING', 'PARTIALLY_PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'VOIDED', 'EXPIRED'] as const)('preserves known Shopify financial status %s', status => {
    expect(mapCustomerOrder(dto(status), trustedLinks).paymentStatus).toBe(status)
  })

  it.each([null, '', 'SUCCESS', 'paid', 'NOT_A_REAL_STATUS'])('maps absent or unknown financial status %s to UNKNOWN', status => {
    expect(mapCustomerOrder(dto(status), trustedLinks).paymentStatus).toBe('UNKNOWN')
  })

  it('exposes separately validated official status and collection links', () => {
    const order = mapCustomerOrder(dto(), trustedLinks)
    expect(order.statusPageUrl).toBe('https://shop.example.com/orders/status/1')
    expect(order.paymentUrl).toBe('https://checkout.example.net/pay/1')

    const untrusted = dto()
    untrusted.statusPageUrl = 'https://attacker.example/orders/status/1'
    untrusted.paymentInformation = { paymentCollectionUrl: 'https://attacker.example/pay/1' }
    expect(mapCustomerOrder(untrusted, trustedLinks)).toMatchObject({ statusPageUrl: null, paymentUrl: null })
  })

  it('never exposes a collection link for a status that does not require payment', () => {
    for (const status of ['PAID', 'AUTHORIZED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'VOIDED', 'EXPIRED', 'UNKNOWN']) {
      expect(mapCustomerOrder(dto(status), trustedLinks).paymentUrl).toBeNull()
    }
  })
})
