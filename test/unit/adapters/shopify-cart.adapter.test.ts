import { describe, expect, it } from 'vitest'
import { mapShopifyCart } from '../../../services/adapters/shopify-cart.adapter'

describe('mapShopifyCart', () => {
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
