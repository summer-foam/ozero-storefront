import type { CheckoutAddress } from '~~/types/checkout'
import type { Cart } from '~~/types/cart'
import {
  addShopifyCartDeliveryAddress,
  getShopifyCart,
  updateShopifyCartBuyerIdentity,
} from '~~/services/api/shopify-cart'

export interface ShopifyCheckoutInput {
  cartId: string
  email: string
  address: CheckoutAddress
}

export interface ShopifyCheckoutContext {
  countryCode: string
}

export interface ShopifyCheckoutResult {
  checkoutUrl: string
  cartId: string
  cart: Cart
}

export class ShopifyCheckoutError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ShopifyCheckoutError'
  }
}

export function getCheckoutRedirect(cart: Cart): string {
  const checkoutUrl = String(cart.checkoutUrl ?? '').trim()
  if (!checkoutUrl) throw new ShopifyCheckoutError('Shopify checkout URL is unavailable.')

  try {
    const url = new URL(checkoutUrl)
    if (url.protocol !== 'https:') throw new Error('unsupported checkout URL protocol')
  } catch {
    throw new ShopifyCheckoutError('Shopify checkout URL is invalid.')
  }

  return checkoutUrl
}

export async function prepareShopifyCheckout(
  input: ShopifyCheckoutInput,
  context: ShopifyCheckoutContext,
): Promise<ShopifyCheckoutResult> {
  const current = await getShopifyCart(input.cartId)
  if (!current.cart?.id || !current.cart.items.length) {
    throw new ShopifyCheckoutError('Your Shopify cart is empty or has expired.')
  }

  const buyer = await updateShopifyCartBuyerIdentity(input.cartId, {
    email: input.email.trim(),
    countryCode: context.countryCode.toUpperCase(),
    phone: input.address.phone.trim(),
  })
  if (!buyer.cart) throw new ShopifyCheckoutError('Shopify could not update checkout contact details.')

  const delivery = await addShopifyCartDeliveryAddress(input.cartId, {
    firstName: input.address.firstName.trim(),
    lastName: input.address.lastName.trim(),
    address1: input.address.address1.trim(),
    address2: input.address.address2.trim(),
    city: input.address.city.trim(),
    provinceCode: input.address.state.trim(),
    zip: input.address.zipCode.trim(),
    countryCode: context.countryCode.toUpperCase(),
    phone: input.address.phone.trim(),
  })
  if (!delivery.cart) throw new ShopifyCheckoutError('Shopify could not update checkout delivery details.')

  return {
    checkoutUrl: getCheckoutRedirect(delivery.cart),
    cartId: delivery.cart.id ?? input.cartId,
    cart: delivery.cart,
  }
}
