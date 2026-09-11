import { describe, expect, it } from 'vitest'
import { mapShopifyCart } from '../../../services/adapters/shopify-cart.adapter'

describe('mapShopifyCart', () => {
  it('uses market line costs and separates actual item and shipping discounts', () => {
    const cart = mapShopifyCart({
      cost: { subtotalAmount: { amount: '3500', currencyCode: 'JPY' }, totalAmount: { amount: '3100', currencyCode: 'JPY' } },
      discountCodes: [{ code: 'SAVE', applicable: true }, { code: 'OLD', applicable: false }],
      discountApplications: [
        { __typename: 'CartAutomaticDiscountApplication', title: 'Auto', targetType: 'LINE_ITEM', totalAllocatedAmount: { amount: '500', currencyCode: 'JPY' } },
        { __typename: 'CartCodeDiscountApplication', code: 'SAVE', targetType: 'LINE_ITEM', totalAllocatedAmount: { amount: '400', currencyCode: 'JPY' } },
        { __typename: 'CartCodeDiscountApplication', code: 'SHIP', targetType: 'SHIPPING_LINE', totalAllocatedAmount: { amount: '600', currencyCode: 'JPY' } },
      ],
      lines: { nodes: [{ id: 'line', quantity: 2, cost: {
        amountPerQuantity: { amount: '2000', currencyCode: 'JPY' }, compareAtAmountPerQuantity: { amount: '2500', currencyCode: 'JPY' },
        subtotalAmount: { amount: '4000', currencyCode: 'JPY' }, totalAmount: { amount: '3100', currencyCode: 'JPY' },
      }, merchandise: { id: 'variant', price: { amount: '20', currencyCode: 'USD' } } }] },
    })
    expect(cart).toMatchObject({ subtotal: 3500, itemsSubtotal: 4000, total: 3100, discountTotal: 900, shippingDiscountTotal: 600,
      discountCodes: [{ code: 'SAVE', applicable: true }, { code: 'OLD', applicable: false }],
      items: [{ price: 2000, originalPrice: 2500, currency: 'JPY', lineSubtotal: 4000, lineTotal: 3100 }],
    })
  })

  it('distinguishes absent totals from a confirmed zero total', () => {
    expect(mapShopifyCart({}).total).toBeUndefined()
    expect(mapShopifyCart({ cost: { totalAmount: { amount: '0', currencyCode: 'USD' } } }).total).toBe(0)
    expect(mapShopifyCart({ cost: { totalAmount: { amount: 'invalid' } } }).total).toBeUndefined()
  })

  it('maps Shopify cart lines and money into the stable cart model', () => {
    const cart = mapShopifyCart({
      id: 'gid://shopify/Cart/1',
      checkoutUrl: 'https://checkout.shopify.com/c/1',
      totalQuantity: 2,
      cost: {
        subtotalAmount: { amount: '40.00', currencyCode: 'USD' },
        totalAmount: { amount: '44.00', currencyCode: 'USD' },
      },
      lines: {
        nodes: [{
          id: 'gid://shopify/CartLine/1',
          quantity: 2,
          merchandise: {
            id: 'gid://shopify/ProductVariant/1',
            title: 'Black / M',
            price: { amount: '20.00', currencyCode: 'USD' },
            selectedOptions: [{ name: 'Color', value: 'Black' }, { name: 'Size', value: 'M' }],
            product: {
              id: 'gid://shopify/Product/1',
              handle: 'winter-glove',
              title: 'Winter Glove',
              featuredImage: { url: 'https://cdn.test/glove.jpg' },
            },
          },
        }],
      },
    })

    expect(cart).toMatchObject({
      id: 'gid://shopify/Cart/1',
      checkoutUrl: 'https://checkout.shopify.com/c/1',
      subtotal: 40,
      total: 44,
      items: [{
        id: 'gid://shopify/CartLine/1',
        productId: 'gid://shopify/Product/1',
        skuId: 'gid://shopify/ProductVariant/1',
        title: 'Winter Glove',
        variant: 'Black / M',
        color: 'Black',
        size: 'M',
        quantity: 2,
        price: 20,
        currency: 'USD',
      }],
    })
  })
})
