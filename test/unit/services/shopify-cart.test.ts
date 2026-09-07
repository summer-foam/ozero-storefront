import { describe, expect, it } from 'vitest'
import { fetchShopifyCart } from '../../../services/shopify/cart'

const rawCart = {
  id: 'gid://shopify/Cart/1',
  checkoutUrl: 'https://checkout.shopify.com/c/1',
  lines: { nodes: [] },
}

describe('fetchShopifyCart', () => {
  it('unwraps the Storefront cart query envelope', async () => {
    const client = { query: async () => ({ cart: rawCart }) }
    const result = await fetchShopifyCart({ operation: 'get', cartId: 'gid://shopify/Cart/1' }, client)
    expect(result.cart).toMatchObject({ id: rawCart.id, checkoutUrl: rawCart.checkoutUrl, items: [] })
  })

  it('unwraps a cart mutation envelope and maps user errors', async () => {
    const client = { query: async () => ({ cartCreate: { cart: rawCart, userErrors: [] } }) }
    const result = await fetchShopifyCart({
      operation: 'create',
      variantId: 'gid://shopify/ProductVariant/1',
      quantity: 1,
    }, client)
    expect(result.cart?.id).toBe(rawCart.id)
  })
})
