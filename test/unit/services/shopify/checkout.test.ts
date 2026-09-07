import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CheckoutAddress } from '../../../../types/checkout'
import type { Cart } from '../../../../types/cart'
import {
  addShopifyCartDeliveryAddress,
  getShopifyCart,
  updateShopifyCartBuyerIdentity,
} from '../../../../services/api/shopify-cart'
import { ShopifyCheckoutError, prepareShopifyCheckout } from '../../../../services/shopify/checkout'

vi.mock('../../../../services/api/shopify-cart', () => ({
  addShopifyCartDeliveryAddress: vi.fn(),
  getShopifyCart: vi.fn(),
  updateShopifyCartBuyerIdentity: vi.fn(),
}))

const cart: Cart = {
  id: 'gid://shopify/Cart/1',
  checkoutUrl: 'https://shopify.test/checkouts/1',
  items: [{
    id: 'gid://shopify/CartLine/1',
    productId: 'gid://shopify/Product/1',
    skuId: 'gid://shopify/ProductVariant/1',
    title: 'Winter Glove',
    quantity: 1,
    price: 40,
    image: '/glove.jpg',
    variant: 'Black / M',
    currency: 'USD',
  }],
  currency: 'USD',
  subtotal: 40,
  total: 40,
}

const address: CheckoutAddress = {
  country: 'United States',
  firstName: 'Alex',
  lastName: 'Taylor',
  address1: '120 Main St',
  address2: 'Apt 4',
  city: 'Denver',
  state: 'CO',
  zipCode: '80202',
  phone: '+14155550100',
}

describe('prepareShopifyCheckout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getShopifyCart).mockResolvedValue({ cart })
    vi.mocked(updateShopifyCartBuyerIdentity).mockResolvedValue({ cart })
    vi.mocked(addShopifyCartDeliveryAddress).mockResolvedValue({ cart })
  })

  it('rejects an expired or empty cart before updating checkout data', async () => {
    vi.mocked(getShopifyCart).mockResolvedValue({ cart: null })

    await expect(prepareShopifyCheckout({
      cartId: cart.id!,
      email: 'shopper@example.com',
      address,
    }, { countryCode: 'US' })).rejects.toThrow(ShopifyCheckoutError)

    expect(updateShopifyCartBuyerIdentity).not.toHaveBeenCalled()
  })

  it('updates buyer identity and one-time delivery address before returning checkout URL', async () => {
    const result = await prepareShopifyCheckout({
      cartId: cart.id!,
      email: 'shopper@example.com',
      address,
    }, { countryCode: 'US' })

    expect(updateShopifyCartBuyerIdentity).toHaveBeenCalledWith(cart.id, {
      email: 'shopper@example.com',
      countryCode: 'US',
      phone: address.phone,
    })
    expect(addShopifyCartDeliveryAddress).toHaveBeenCalledWith(cart.id, {
      firstName: 'Alex',
      lastName: 'Taylor',
      address1: '120 Main St',
      address2: 'Apt 4',
      city: 'Denver',
      provinceCode: 'CO',
      zip: '80202',
      countryCode: 'US',
      phone: '+14155550100',
    })
    expect(result).toEqual({ checkoutUrl: cart.checkoutUrl, cartId: cart.id, cart })
  })

  it('rejects a cart without a checkout URL', async () => {
    vi.mocked(addShopifyCartDeliveryAddress).mockResolvedValue({
      cart: { ...cart, checkoutUrl: '' },
    })

    await expect(prepareShopifyCheckout({
      cartId: cart.id!,
      email: 'shopper@example.com',
      address,
    }, { countryCode: 'US' })).rejects.toThrow(/checkout URL/i)
  })
})
