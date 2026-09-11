import { describe, expect, it } from 'vitest'
import {
  buildShopifyCartMutation,
  parseShopifyCartRequest,
} from '../../../server/utils/shopify/cart'

describe('Shopify cart request contract', () => {
  it('replaces merchandise on the existing cart line while retaining quantity', () => {
    const built = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'update', cartId: 'gid://shopify/Cart/1',
      lineId: 'gid://shopify/CartLine/1', variantId: 'gid://shopify/ProductVariant/2', quantity: 3,
    }))
    expect(built.variables.lines).toEqual([{ id: 'gid://shopify/CartLine/1', merchandiseId: 'gid://shopify/ProductVariant/2', quantity: 3 }])
  })
  it('preserves every discount code instead of silently truncating the replacement list', () => {
    const discountCodes = Array.from({ length: 250 }, (_, index) => `CODE${index}`)
    const request = parseShopifyCartRequest({ operation: 'discount', cartId: 'gid://shopify/Cart/1', discountCodes })
    expect(buildShopifyCartMutation(request).variables.discountCodes).toEqual(discountCodes)
  })

  it('rejects an oversized discount list without silently deleting existing codes', () => {
    expect(() => parseShopifyCartRequest({
      operation: 'discount', cartId: 'gid://shopify/Cart/1',
      discountCodes: Array.from({ length: 251 }, (_, index) => `CODE${index}`),
    })).toThrow(/250/)
  })

  it.each(['get', 'add', 'update', 'remove', 'discount', 'buyerIdentity', 'deliveryAddress'])('preserves the full cart ID for %s', (operation) => {
    const cartId = 'gid://shopify/Cart/test-token?key=test-secret'
    const request = parseShopifyCartRequest({
      operation, cartId, variantId: 'gid://shopify/ProductVariant/1',
      lineId: 'gid://shopify/CartLine/1', quantity: 1, discountCodes: [],
      buyerIdentity: { countryCode: 'US' },
      address: { address1: '1 Test St', city: 'Boston', zip: '02108', countryCode: 'US' },
    })
    expect(request.cartId).toBe(cartId)
    expect(buildShopifyCartMutation(request).variables.cartId).toBe(cartId)
  })

  it('does not assume a fixed cart token format or a 500-character ID limit', () => {
    const cartId = `gid://shopify/Cart/${'opaque:token='.repeat(50)}?key=secret%2Bvalue`
    expect(parseShopifyCartRequest({ operation: 'get', cartId }).cartId).toBe(cartId)
  })

  it.each([
    'https://shopify/Cart/1?key=secret', 'gid://shopify/ProductVariant/1?key=secret',
    'gid://shopify/Cart/?key=secret', 'gid://shopify/Cart/token?key=',
    'gid://shopify/Cart/token?key=secret#fragment', 'gid://shopify/Cart/to\nken?key=secret',
    123, {},
  ])('rejects malformed cart ID %#', (cartId) => {
    expect(() => parseShopifyCartRequest({ operation: 'get', cartId })).toThrow('cartId is invalid.')
  })

  it('does not accept a cart secret on a variant ID', () => {
    expect(() => parseShopifyCartRequest({ operation: 'create', variantId: 'gid://shopify/ProductVariant/1?key=secret', quantity: 1 })).toThrow('variantId is invalid.')
  })

  it.each(['update', 'remove'])('preserves Shopify CartLine cart parameters for %s', (operation) => {
    const lineId = 'gid://shopify/CartLine/test-line?cart=opaque-cart-token'
    const request = parseShopifyCartRequest({ operation, cartId: 'gid://shopify/Cart/token?key=secret', lineId, quantity: 1 })
    const variables = buildShopifyCartMutation(request).variables
    expect(request.lineId).toBe(lineId)
    if (operation === 'update') expect(variables.lines).toEqual([{ id: lineId, quantity: 1 }])
    else expect(variables.lineIds).toEqual([lineId])
  })

  it.each(['gid://shopify/Cart/token?cart=token', 'gid://shopify/CartLine/line?cart=', 'gid://shopify/CartLine/line?key=secret'])('rejects malformed line IDs %#', (lineId) => {
    expect(() => parseShopifyCartRequest({ operation: 'remove', cartId: 'gid://shopify/Cart/token?key=secret', lineId })).toThrow('lineId is invalid.')
  })

  it('requires a variant id and positive quantity for create/add', () => {
    expect(() => parseShopifyCartRequest({ operation: 'add' })).toThrow(/variant/i)
    expect(() => parseShopifyCartRequest({
      operation: 'add',
      cartId: 'gid://shopify/Cart/1',
      variantId: 'gid://shopify/ProductVariant/1',
      quantity: 0,
    })).toThrow(/quantity/i)
  })

  it('builds cartCreate with buyer country context and line input', () => {
    const request = parseShopifyCartRequest({
      operation: 'create',
      variantId: 'gid://shopify/ProductVariant/1',
      quantity: 2,
      country: 'US',
    })
    const built = buildShopifyCartMutation(request)

    expect(built.query).toContain('cartCreate(input: $input)')
    expect(built.query).toContain('checkoutUrl')
    expect(built.variables).toMatchObject({
      input: {
        lines: [{ merchandiseId: 'gid://shopify/ProductVariant/1', quantity: 2 }],
        buyerIdentity: { countryCode: 'US' },
      },
    })
  })

  it('builds update and remove mutations with Shopify line ids', () => {
    const update = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'update',
      cartId: 'gid://shopify/Cart/1',
      lineId: 'gid://shopify/CartLine/1',
      quantity: 3,
    }))
    const remove = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'remove',
      cartId: 'gid://shopify/Cart/1',
      lineId: 'gid://shopify/CartLine/1',
    }))

    expect(update.query).toContain('cartLinesUpdate(cartId: $cartId, lines: $lines)')
    expect(update.variables.lines).toEqual([{ id: 'gid://shopify/CartLine/1', quantity: 3 }])
    expect(remove.query).toContain('cartLinesRemove(cartId: $cartId, lineIds: $lineIds)')
    expect(remove.variables.lineIds).toEqual(['gid://shopify/CartLine/1'])
  })

  it('builds buyer identity and delivery address mutations for checkout bridge', () => {
    const buyer = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'buyerIdentity',
      cartId: 'gid://shopify/Cart/1',
      buyerIdentity: {
        email: 'shopper@example.com',
        countryCode: 'US',
        phone: '+14155550100',
      },
    }))
    const delivery = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'deliveryAddress',
      cartId: 'gid://shopify/Cart/1',
      address: {
        firstName: 'Alex',
        lastName: 'Taylor',
        address1: '120 Main St',
        address2: 'Apt 4',
        city: 'Denver',
        provinceCode: 'CO',
        zip: '80202',
        countryCode: 'US',
        phone: '+14155550100',
      },
    }))

    expect(buyer.query).toContain('cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity)')
    expect(buyer.variables).toMatchObject({
      cartId: 'gid://shopify/Cart/1',
      buyerIdentity: { email: 'shopper@example.com', countryCode: 'US' },
    })
    expect(delivery.query).toContain('cartDeliveryAddressesAdd(cartId: $cartId, addresses: $addresses)')
    expect(delivery.variables).toMatchObject({
      cartId: 'gid://shopify/Cart/1',
      addresses: [{ selected: true, oneTimeUse: true }],
    })
  })
})
