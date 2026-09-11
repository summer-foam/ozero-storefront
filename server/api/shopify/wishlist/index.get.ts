import { requireWishlistSession, privateCustomerResponse, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { createShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { readCustomerWishlist } from '~~/services/shopify/wishlist'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    const session = await requireWishlistSession(event)
    const result = await readCustomerWishlist(session.user.id, createShopifyAdminClient(useRuntimeConfig().shopify))
    return { productIds: result.productIds }
  } catch (error) { customerRouteError(error) }
})
