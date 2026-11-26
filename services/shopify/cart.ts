import { mapShopifyCart, type ShopifyCartPayload } from '~~/services/adapters/shopify-cart.adapter'
import type { StorefrontContextOptions } from '~~/config/storefront-markets'
import {
  buildShopifyCartMutation,
  type ShopifyCartRequest,
} from '~~/server/utils/shopify/cart'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { Cart, CartUserError, CartWarning } from '~~/types/cart'

interface ShopifyCartMutationPayload {
  cart?: ShopifyCartPayload | null
  userErrors?: Array<{ field?: string[] | null; message?: string | null; code?: string | null }> | null
  warnings?: Array<{ code?: string | null; message?: string | null; target?: string | null }> | null
}

interface ShopifyCartQueryPayload {
  cart?: ShopifyCartPayload | null
}

export class ShopifyCartMutationError extends Error {
  constructor(message: string, readonly userErrors: CartUserError[] = [], readonly warnings: CartWarning[] = []) {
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
  options: StorefrontContextOptions = {},
): Promise<ShopifyCartResponse> {
  const built = buildShopifyCartMutation(request, options)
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
  const userErrors: CartUserError[] = (mutation.userErrors ?? []).map(error => ({
    message: String(error.message ?? 'Shopify rejected the cart change.'),
    ...(error.code ? { code: error.code } : {}),
    ...(error.field ? { field: error.field } : {}),
  }))
  const warnings: CartWarning[] = (mutation.warnings ?? []).map(warning => ({
    code: String(warning.code ?? ''), message: String(warning.message ?? ''),
    ...(warning.target ? { target: warning.target } : {}),
  }))
  if (userErrors.length) throw new ShopifyCartMutationError(userErrors[0]!.message, userErrors, warnings)
  return { cart: mutation.cart ? { ...mapShopifyCart(mutation.cart), warnings } : null }
}
