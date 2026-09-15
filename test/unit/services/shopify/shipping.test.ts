import { describe, expect, it, vi } from 'vitest'
import { mapShopifyShipping } from '../../../../services/adapters/shopify-shipping.adapter'
import { parseShippingQuoteRequest, quoteShopifyShipping } from '../../../../services/shopify/shipping'

const group = (id: string, amounts: string[], currencyCode = 'USD') => ({ id, deliveryOptions: amounts.map((amount, i) => ({ handle: `${id}-${i}`, title: 'Standard', deliveryMethodType: 'SHIPPING', estimatedCost: { amount, currencyCode } })) })
const request = { cartId: 'gid://shopify/Cart/test?key=secret', country: 'US', language: 'EN', address: { address1: '131 Greene Street', city: 'New York', provinceCode: 'NY', zip: '10012', countryCode: 'US' } }
const money = { amount: '20.00', currencyCode: 'USD' }
const rawCart = () => ({ id: request.cartId, buyerIdentity: { countryCode: 'US' }, cost: { subtotalAmount: money, totalAmount: money }, lines: { nodes: [], pageInfo: { hasNextPage: false } }, delivery: { addresses: [] } })

describe('shipping quotation', () => {
  it('sums the cheapest option in every group, including zero', () => {
    expect(mapShopifyShipping([group('a', ['5.10', '9']), group('b', ['0', '2'])])).toMatchObject({ status: 'ready', amountCents: 510, isFrom: true })
  })
  it('excludes free pickup from shipping rates', () => {
    const mixed = group('a', ['0', '10'])
    mixed.deliveryOptions[0]!.deliveryMethodType = 'PICK_UP'
    expect(mapShopifyShipping([mixed])).toMatchObject({ status: 'ready', amountCents: 1000, isFrom: false })
  })
  it.each(['PICK_UP', 'PICKUP_POINT', 'LOCAL', 'RETAIL', 'NONE', '', 'UNKNOWN'])('returns no shipping options for method %s', method => {
    const pickup = group('a', ['0'])
    pickup.deliveryOptions[0]!.deliveryMethodType = method
    expect(mapShopifyShipping([pickup])).toMatchObject({ status: 'unavailable', amountCents: null, reason: 'no-options' })
  })
  it('rejects missing, malformed, duplicate and mixed currency groups', () => {
    for (const groups of [[], [group('a', [])], [group('a', ['-1'])], [group('a', ['1.001'])], [group('a', ['2'], 'CAD')], [group('a', ['2']), group('a', ['2'])]]) {
      expect(mapShopifyShipping(groups)).toMatchObject({ status: 'unavailable', amountCents: null })
    }
  })
  it('requires a complete secret and matching address country', () => {
    expect(() => parseShippingQuoteRequest({ ...request, cartId: 'gid://shopify/Cart/test' })).toThrow()
    expect(() => parseShippingQuoteRequest({ ...request, address: { ...request.address, countryCode: 'CA' } })).toThrow()
    expect(() => parseShippingQuoteRequest({ ...request, address: { ...request.address, provinceCode: undefined } })).toThrow()
  })
  it('updates the existing one-time address and reads every delivery page', async () => {
    const cart = rawCart()
    const query = vi.fn().mockResolvedValueOnce({ cart: { ...cart, delivery: { addresses: [{ id: 'address', oneTimeUse: true, selected: true, address: { ...request.address, zip: '10013' } }] } } })
      .mockResolvedValueOnce({ cartDeliveryAddressesUpdate: { cart: { id: request.cartId }, userErrors: [] } })
      .mockResolvedValueOnce({ cart: { ...cart, deliveryGroups: { nodes: [group('a', ['5'])], pageInfo: { hasNextPage: true, endCursor: 'next' } } } })
      .mockResolvedValueOnce({ cart: { ...cart, deliveryGroups: { nodes: [group('b', ['7'])], pageInfo: { hasNextPage: false, endCursor: null } } } })
    const result = await quoteShopifyShipping(request, { query }, false)
    expect(query.mock.calls[1]![0]).toContain('cartDeliveryAddressesUpdate')
    expect(query.mock.calls[1]![1].addresses[0]).toMatchObject({ id: 'address', oneTimeUse: true, selected: true })
    expect(query.mock.calls[1]![1].addresses[0].address.deliveryAddress.address2).toBe('')
    expect(result.estimate.amountCents).toBe(1200)
    expect(result.cart?.id).toBe(request.cartId)
  })
  it('rejects address mutation errors without exposing the address', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cart: rawCart() }).mockResolvedValueOnce({ cartDeliveryAddressesAdd: { userErrors: [{ message: 'private street address' }] } }).mockResolvedValueOnce({ cart: rawCart() })
    const result = await quoteShopifyShipping(request, { query }, false)
    expect(result).toMatchObject({ cart: { id: request.cartId }, estimate: { status: 'unavailable' } })
    expect(JSON.stringify(result)).not.toContain('private street address')
  })
  it('reuses an identical selected one-time address without a mutation', async () => {
    const cart = { ...rawCart(), delivery: { addresses: [{ id: 'address', oneTimeUse: true, selected: true, address: request.address }] } }
    const query = vi.fn().mockResolvedValueOnce({ cart }).mockResolvedValueOnce({ cart: { ...cart, deliveryGroups: { nodes: [group('a', ['0'])], pageInfo: { hasNextPage: false } } } })
    expect((await quoteShopifyShipping(request, { query }, false)).estimate.amountCents).toBe(0)
    expect(query).toHaveBeenCalledTimes(2)
    expect(query.mock.calls.some(call => call[0].includes('mutation'))).toBe(false)
  })
  it('refreshes the cart after a carrier failure', async () => {
    const cart = rawCart()
    const query = vi.fn().mockResolvedValueOnce({ cart }).mockResolvedValueOnce({ cartDeliveryAddressesAdd: { cart: { id: request.cartId }, userErrors: [] } }).mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({ cart })
    const result = await quoteShopifyShipping(request, { query }, true)
    expect(query.mock.calls[2]![0]).toContain('@defer')
    expect(result).toMatchObject({ cart: { id: request.cartId }, estimate: { status: 'unavailable', reason: 'request-failed' } })
  })
  it('requires cart synchronization if an ambiguous address mutation cannot be reconciled', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cart: rawCart() }).mockRejectedValueOnce(new Error('mutation response lost')).mockRejectedValueOnce(new Error('refresh failed'))
    await expect(quoteShopifyShipping(request, { query }, true)).rejects.toMatchObject({ name: 'ShopifyCartContextError' })
  })
  it('bounds the transaction and reserves five seconds for reconciliation', async () => {
    let elapsed = 0
    const now = vi.spyOn(Date, 'now').mockImplementation(() => elapsed)
    const query = vi.fn().mockResolvedValueOnce({ cart: rawCart() }).mockImplementationOnce(async () => {
      elapsed = 30_001
      return { cartDeliveryAddressesAdd: { cart: { id: request.cartId }, userErrors: [] } }
    }).mockResolvedValueOnce({ cart: rawCart() })
    try {
      expect((await quoteShopifyShipping(request, { query }, true)).estimate.status).toBe('unavailable')
      expect(query).toHaveBeenCalledTimes(3)
      expect(query.mock.calls[0]![2]).toEqual({ timeoutMs: 30_000 })
      expect(query.mock.calls[2]![2]).toEqual({ timeoutMs: 5_000 })
    } finally { now.mockRestore() }
  })
  it('rejects pagination that cannot be completed', async () => {
    const cart = rawCart()
    const query = vi.fn().mockResolvedValueOnce({ cart }).mockResolvedValueOnce({ cartDeliveryAddressesAdd: { cart: { id: request.cartId }, userErrors: [] } }).mockResolvedValueOnce({ cart: { ...cart, deliveryGroups: { nodes: [group('a', ['5'])], pageInfo: { hasNextPage: true, endCursor: null } } } })
    expect((await quoteShopifyShipping(request, { query }, false)).estimate.status).toBe('unavailable')
  })
  it('rejects truncated cart lines and unknown cart currency before writing', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cart: { ...rawCart(), lines: { nodes: [], pageInfo: { hasNextPage: true } } } })
    await expect(quoteShopifyShipping(request, { query }, false)).rejects.toThrow('incomplete')
    expect(query).toHaveBeenCalledTimes(1)
    query.mockResolvedValueOnce({ cart: { ...rawCart(), cost: { subtotalAmount: { amount: '20' }, totalAmount: money } } })
    expect((await quoteShopifyShipping(request, { query }, false)).estimate.reason).toBe('currency')
    expect(query).toHaveBeenCalledTimes(2)
  })
  it('does not subtract a shipping discount from unselected option costs', async () => {
    const cart = { ...rawCart(), delivery: { addresses: [{ id: 'address', oneTimeUse: true, selected: true, address: request.address }] }, discountApplications: [{ targetType: 'SHIPPING_LINE', totalAllocatedAmount: { amount: '5', currencyCode: 'USD' } }] }
    const query = vi.fn().mockResolvedValueOnce({ cart }).mockResolvedValueOnce({ cart: { ...cart, deliveryGroups: { nodes: [group('a', ['10'])], pageInfo: { hasNextPage: false } } } })
    expect((await quoteShopifyShipping(request, { query }, false)).estimate).toMatchObject({ status: 'unavailable', amountCents: null })
  })
  it('serializes address transactions on the shared cart lock', async () => {
    let release!: () => void
    const blocked = new Promise<void>(resolve => { release = resolve })
    const cart = { ...rawCart(), delivery: { addresses: [{ id: 'address', oneTimeUse: true, selected: true, address: request.address }] }, deliveryGroups: { nodes: [group('a', ['5'])], pageInfo: { hasNextPage: false } } }
    const query = vi.fn().mockImplementationOnce(async () => { await blocked; return { cart } }).mockResolvedValue({ cart })
    const first = quoteShopifyShipping(request, { query }, false)
    const second = quoteShopifyShipping(request, { query }, false)
    await new Promise(resolve => setImmediate(resolve))
    expect(query).toHaveBeenCalledTimes(1)
    release()
    await Promise.all([first, second])
    expect(query).toHaveBeenCalledTimes(4)
  })
})
