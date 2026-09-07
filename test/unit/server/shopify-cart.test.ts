import { describe, expect, it } from 'vitest'
import {
  buildShopifyCartMutation,
  parseShopifyCartRequest,
} from '../../../server/utils/shopify/cart'

describe('Shopify cart request contract', () => {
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
