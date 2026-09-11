import { requireWishlistSession, privateCustomerResponse, assertCustomerOrigin, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { createShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { updateCustomerWishlist } from '~~/services/shopify/wishlist'
import { parseWishlistChange, WishlistInputError } from '~~/utils/wishlist'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    assertCustomerOrigin(event)
    const session = await requireWishlistSession(event)
    const body = await readRawBody(event)
    if (!body || body.length > 12000) throw new CustomerAuthError(400, 'Invalid wishlist request.')
    let input: unknown
    try { input = JSON.parse(body) } catch { throw new CustomerAuthError(400, 'Invalid wishlist request.') }
    const change = parseWishlistChange(input)
    const productIds = await updateCustomerWishlist(session.user.id, change, createShopifyAdminClient(useRuntimeConfig().shopify))
    return { productIds }
  } catch (error) {
    if (error instanceof WishlistInputError) throw createError({ statusCode: 400, statusMessage: error.message })
    customerRouteError(error)
  }
})
