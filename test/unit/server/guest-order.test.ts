import { describe, expect, it, vi } from 'vitest'
import { lookupGuestOrder, parseGuestOrderInput } from '../../../server/utils/shopify/guest-order'
import { mapShopifyGuestOrder } from '../../../services/adapters/shopify-guest-order.adapter'

const now = Date.parse('2026-09-10T12:00:00Z')
const input = { orderNumber: ' 1001 ', email: ' Shopper@Example.com ' }
const money = (amount: string) => ({ presentmentMoney: { amount, currencyCode: 'JPY' } })
function order() {
  return {
    id: 'gid://shopify/Order/1', name: '#1001', email: 'shopper@example.com', createdAt: '2026-09-01T00:00:00Z',
    displayFinancialStatus: 'PARTIALLY_REFUNDED', displayFulfillmentStatus: 'PARTIALLY_FULFILLED', cancelledAt: null,
    presentmentCurrencyCode: 'JPY', currentSubtotalPriceSet: money('4000'), currentTotalDiscountsSet: money('200'),
    currentShippingPriceSet: money('500'), currentTotalTaxSet: money('450'), currentTotalPriceSet: money('4950'), taxesIncluded: false,
    lineItems: { nodes: [{ id: 'gid://shopify/LineItem/1', title: 'Gloves', variantTitle: 'Small', quantity: 2, currentQuantity: 1, originalUnitPriceSet: money('2100'), image: { url: 'https://cdn.shopify.com/gloves.jpg', altText: 'Gloves' } }], pageInfo: { hasNextPage: false, endCursor: null as string | null } },
    fulfillmentsCount: { count: 1, precision: 'EXACT' },
    fulfillments: [{ id: 'gid://shopify/Fulfillment/1', status: 'SUCCESS', displayStatus: 'IN_TRANSIT', createdAt: '2026-09-02T00:00:00Z', estimatedDeliveryAt: null, trackingInfo: [{ number: 'TRACK1', company: 'DHL', url: 'https://tracking.example/1' }] }],
  }
}
function client(candidates = [order()], detail = order(), hasNextPage = false) {
  const request = vi.fn().mockResolvedValueOnce({ orders: { nodes: candidates, pageInfo: { hasNextPage } } }).mockResolvedValue({ order: detail })
  return { request }
}

describe('Shopify guest lookup', () => {
  it('does not expose shipping context or contact data in the public order', async () => {
    const raw = { ...order(), shippingAddress: { zip: '100-0001', countryCodeV2: 'JP', phone: '+81 90 1234 5678' } }
    const enrich = vi.fn()
    const result = await lookupGuestOrder(input, client([raw], raw), now, enrich)
    expect(enrich).toHaveBeenCalledWith(result, { postalCode: '100-0001', countryCode: 'JP', phoneLast4: '5678' })
    expect(JSON.stringify(result)).not.toContain('+81 90 1234 5678')
    expect(JSON.stringify(result)).not.toContain('100-0001')
    enrich.mockClear()
    await expect(lookupGuestOrder({ ...input, email: 'wrong@example.com' }, client([raw], raw), now, enrich)).rejects.toMatchObject({ statusCode: 404 })
    expect(enrich).not.toHaveBeenCalled()
  })
  it('normalizes credentials and maps only the public read-only summary in presentment currency', async () => {
    const admin = client()
    const result = await lookupGuestOrder(input, admin, now)
    expect(result).toMatchObject({ number: '#1001', currency: 'JPY', paymentStatus: 'partially_refunded', fulfillmentStatus: 'partially_fulfilled', totals: { total: '4950', subtotal: '4000', tax: '450' } })
    expect(result.items[0]).toMatchObject({ quantity: 2, currentQuantity: 1, unitPrice: '2100' })
    expect(result.shipments[0]?.tracking[0]?.number).toBe('TRACK1')
    expect(result).not.toHaveProperty('email')
    expect(result).not.toHaveProperty('shippingAddress')
    expect(result).not.toHaveProperty('actions')
    expect(result).not.toHaveProperty('id')
    expect(admin.request.mock.calls[0]?.[1].query).toContain('created_at:>=')
    expect(admin.request.mock.calls[0]?.[1].query).toContain('email:"shopper@example.com"')
  })
  it.each([
    { name: '#10010' }, { email: 'someone@example.com' }, { email: null },
    { createdAt: '2026-07-12T11:59:59.999Z' }, { createdAt: 'invalid' }, { createdAt: '2026-09-11T00:00:00Z' },
  ])('rejects non-exact or unavailable orders uniformly: %j', async change => {
    const admin = client([{ ...order(), ...change } as ReturnType<typeof order>])
    await expect(lookupGuestOrder(input, admin, now)).rejects.toMatchObject({ statusCode: 404 })
    expect(admin.request).toHaveBeenCalledTimes(1)
  })
  it('accepts the inclusive 60-day boundary and preserves merchant name prefixes', async () => {
    const value = { ...order(), name: 'OZERO-1001-US', createdAt: '2026-07-12T12:00:00Z' }
    expect((await lookupGuestOrder({ ...input, orderNumber: value.name }, client([value], value), now)).number).toBe(value.name)
  })
  it('does not disclose ambiguous or incomplete search matches', async () => {
    await expect(lookupGuestOrder(input, client([order(), order()]), now)).rejects.toMatchObject({ statusCode: 404 })
    await expect(lookupGuestOrder(input, client([order()], order(), true), now)).rejects.toMatchObject({ statusCode: 404 })
    await expect(lookupGuestOrder(input, client([]), now)).rejects.toMatchObject({ statusCode: 404 })
  })
  it('rechecks credentials on the detail read', async () => {
    await expect(lookupGuestOrder(input, client([order()], { ...order(), email: 'changed@example.com' }), now)).rejects.toMatchObject({ statusCode: 404 })
  })
  it('collects subsequent item pages and refuses stalled pagination or incomplete shipments', async () => {
    const first = order(); first.lineItems.pageInfo = { hasNextPage: true, endCursor: 'next' }
    const next = order(); next.lineItems.nodes[0]!.id = 'gid://shopify/LineItem/2'
    const admin = client([order()], first)
    admin.request.mockReset().mockResolvedValueOnce({ orders: { nodes: [order()], pageInfo: { hasNextPage: false } } }).mockResolvedValueOnce({ order: first }).mockResolvedValueOnce({ order: next })
    expect((await lookupGuestOrder(input, admin, now)).items).toHaveLength(2)
    await expect(lookupGuestOrder(input, client([order()], first), now)).rejects.toMatchObject({ statusCode: 502 })
    const incomplete = order(); incomplete.fulfillmentsCount.count = 2
    await expect(lookupGuestOrder(input, client([order()], incomplete), now)).rejects.toMatchObject({ statusCode: 502 })
  })
  it('escapes Shopify search syntax without treating it as credentials or broadening access', async () => {
    const value = { ...order(), name: 'A" OR name:*' }
    const admin = client([value], value)
    await lookupGuestOrder({ ...input, orderNumber: value.name }, admin, now)
    expect(admin.request.mock.calls[0]?.[1].query).toContain('name:"A\\" OR name:*"')
  })
  it.each([{}, { ...input, email: '' }, { ...input, email: 'x' }, { ...input, orderNumber: '\n' }, { ...input, orderNumber: 'a'.repeat(65) }, { ...input, captchaToken: 123 }])('rejects invalid input before a read: %j', value => {
    expect(() => parseGuestOrderInput(value)).toThrow()
  })
  it('rejects unsafe links and invalid money instead of inventing zero totals', () => {
    const value = order(); value.fulfillments[0]!.trackingInfo[0]!.url = 'javascript:alert(1)'
    expect(mapShopifyGuestOrder(value).shipments[0]?.tracking[0]?.url).toBe('')
    value.currentTotalPriceSet.presentmentMoney.amount = 'NaN'
    expect(() => mapShopifyGuestOrder(value)).toThrow()
  })
})

describe('checkout receipt order identity', () => {
  const receipt = { orderNumber: 'CONFIRMATION', orderId: 'gid://shopify/Order/1', email: 'shopper@example.com' }
  it('uses the exact checkout order ID and still verifies the order email', async () => {
    const admin = { request: vi.fn().mockResolvedValue({ order: order() }) }
    const result = await lookupGuestOrder(receipt, admin, now)
    expect(result.number).toBe('#1001')
    expect(admin.request.mock.calls[0]?.[1]).toEqual({ id: 'gid://shopify/Order/1' })
  })
  it.each([{ email: 'wrong@example.com' }, { id: 'gid://shopify/Order/2' }, { createdAt: '2020-01-01T00:00:00Z' }])('refuses a mismatched receipt identity %j', async change => {
    const admin = { request: vi.fn().mockResolvedValue({ order: { ...order(), ...change } }) }
    await expect(lookupGuestOrder(receipt, admin, now)).rejects.toMatchObject({ statusCode: 404 })
  })
  it('rejects missing email and malformed IDs before accessing Shopify', async () => {
    expect(() => parseGuestOrderInput({ ...receipt, email: '' })).toThrow()
    expect(() => parseGuestOrderInput({ ...receipt, orderId: 'gid://shopify/Customer/1' })).toThrow()
  })
})
