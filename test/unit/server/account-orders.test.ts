import { describe, expect, it } from 'vitest'
import { assertOrderOwner, automaticCancellation, automaticAddressChange } from '../../../server/utils/account-orders/eligibility'

const order = () => ({ id: 'gid://shopify/Order/1', customer: { id: 'gid://shopify/Customer/1' }, cancelledAt: null, displayFinancialStatus: 'PENDING', displayFulfillmentStatus: 'UNFULFILLED', transactions: [], returns: { nodes: [], pageInfo: { hasNextPage: false } }, fulfillments: [], fulfillmentOrders: { nodes: [{ status: 'OPEN', requestStatus: 'UNSUBMITTED', fulfillmentHolds: [], assignedLocation: { location: { fulfillmentService: null } } }], pageInfo: { hasNextPage: false } }, shippingAddress: { countryCodeV2: 'US', provinceCode: 'CA', zip: '94043' } })
describe('order ownership and conservative eligibility', () => {
  it('denies another customer, a missing customer, and email authorization', () => {
    expect(() => assertOrderOwner(order(), 'gid://shopify/Customer/2')).toThrow()
    expect(() => assertOrderOwner({ ...order(), customer: null }, 'gid://shopify/Customer/1')).toThrow()
  })
  it('only auto cancels known unpaid, untouched manual fulfillment orders', () => {
    expect(automaticCancellation(order(), true)).toBe(true)
    expect(automaticCancellation(order(), false)).toBe(false)
    for (const status of ['PAID', 'AUTHORIZED', 'PARTIALLY_PAID', 'UNKNOWN']) expect(automaticCancellation({ ...order(), displayFinancialStatus: status }, true)).toBe(false)
    expect(automaticCancellation({ ...order(), transactions: [{ kind: 'AUTHORIZATION', status: 'SUCCESS' }] }, true)).toBe(false)
    expect(automaticCancellation({ ...order(), displayFulfillmentStatus: 'PARTIALLY_FULFILLED' }, true)).toBe(false)
    const accepted = order(); accepted.fulfillmentOrders.nodes[0]!.requestStatus = 'ACCEPTED'
    expect(automaticCancellation(accepted, true)).toBe(false)
    expect(automaticCancellation({ ...order(), fulfillmentOrders: null }, true)).toBe(false)
  })
  it('only auto changes addresses inside the original tax and shipping region', () => {
    const address = { countryCode: 'US', provinceCode: 'CA', zip: '94043' }
    expect(automaticAddressChange(order(), address, true)).toBe(true)
    expect(automaticAddressChange(order(), { ...address, zip: '94044' }, true)).toBe(false)
    expect(automaticAddressChange(order(), { ...address, countryCode: 'JP' }, true)).toBe(false)
    expect(automaticAddressChange({ ...order(), shippingAddress: null }, address, true)).toBe(false)
  })
})
