import { privateCustomerResponse, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import { resolveWishlistProducts } from '~~/services/shopify/wishlist-products'
import { validateWishlistIds, WishlistInputError } from '~~/utils/wishlist'
import { parseShopifyCatalogRequest, ShopifyCatalogInputError } from '~~/server/utils/shopify/catalog'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    // This is a read-only public catalog lookup. Guests do not need OAuth configuration.
    const body = await readRawBody(event)
    if (!body || body.length > 12000) throw new CustomerAuthError(400, 'Invalid wishlist request.')
    let input: { productIds?: unknown; country?: unknown; language?: unknown }
    try { input = JSON.parse(body) } catch { throw new CustomerAuthError(400, 'Invalid wishlist request.') }
    if (!input || typeof input !== 'object') throw new CustomerAuthError(400, 'Invalid wishlist request.')
    const productIds = validateWishlistIds(input.productIds)
    const context = parseShopifyCatalogRequest({ operation: 'products', country: input.country, language: input.language })
    return await resolveWishlistProducts(productIds, createConfiguredStorefrontGraphqlClient(useRuntimeConfig().shopify), { country: context.country, language: context.language })
  } catch (error) {
    if (error instanceof ShopifyCatalogInputError) throw createError({ statusCode: 400, statusMessage: 'Invalid storefront context' })
    if (error instanceof WishlistInputError) throw createError({ statusCode: 400, statusMessage: error.message })
    customerRouteError(error)
  }
})
