import { mapShopifyCart, type ShopifyCartPayload } from '~~/services/adapters/shopify-cart.adapter'
import {
  buildShopifyCartMutation,
  type ShopifyCartRequest,
} from '~~/server/utils/shopify/cart'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { Cart } from '~~/types/cart'

interface ShopifyCartMutationPayload {
  cart?: ShopifyCartPayload | null
  userErrors?: Array<{ field?: string[] | null; message?: string | null; code?: string | null }> | null
}

interface ShopifyCartQueryPayload {
  cart?: ShopifyCartPayload | null
}

export class ShopifyCartMutationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ShopifyCartMutationError'
  }
}

interface ShopifyCartResponse {
  cart: Cart | null
}

export async function fetchShopifyCart(
  request: ShopifyCartRequest,
  client: StorefrontGraphqlClient,
): Promise<ShopifyCartResponse> {
  const built = buildShopifyCartMutation(request)
  const payload = await client.query<ShopifyCartQueryPayload | Record<string, ShopifyCartMutationPayload | undefined>>(
    built.query,
    built.variables,
  )

  if (request.operation === 'get') {
    const query = payload as ShopifyCartQueryPayload
    return { cart: query.cart ? mapShopifyCart(query.cart) : null }
  }

  const mutationName = {
    create: 'cartCreate',
    add: 'cartLinesAdd',
    update: 'cartLinesUpdate',
    remove: 'cartLinesRemove',
    discount: 'cartDiscountCodesUpdate',
    buyerIdentity: 'cartBuyerIdentityUpdate',
    deliveryAddress: 'cartDeliveryAddressesAdd',
  }[request.operation]
  const mutation = (payload as Record<string, ShopifyCartMutationPayload | undefined>)[mutationName!] ?? {}
  const userError = mutation.userErrors?.find(error => error?.message)
  if (userError) throw new ShopifyCartMutationError(String(userError.message))
  return { cart: mutation.cart ? mapShopifyCart(mutation.cart) : null }
}
