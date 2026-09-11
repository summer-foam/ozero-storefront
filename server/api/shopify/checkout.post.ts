import { createError, defineEventHandler, readBody, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { prepareHostedCheckout } from '~~/server/utils/shopify/checkout'
import { parseShopifyCartRequest, ShopifyCartInputError } from '~~/server/utils/shopify/cart'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import { ShopifyCheckoutError } from '~~/services/shopify/checkout'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  try {
    const body = await readBody(event)
    const request = parseShopifyCartRequest({ operation: 'get', cartId: body?.cartId })
    if (!request.cartId) throw new ShopifyCartInputError('cartId is required.')
    const config = useRuntimeConfig().shopify
    return await prepareHostedCheckout(request.cartId, config, createConfiguredStorefrontGraphqlClient(config))
  } catch (error) {
    if (error instanceof ShopifyCartInputError) throw createError({ statusCode: 400, statusMessage: 'Invalid Shopify cart.' })
    if (error instanceof ShopifyConfigurationError) throw createError({ statusCode: 503, statusMessage: 'Shopify checkout is not configured.' })
    if (error instanceof ShopifyCheckoutError) throw createError({ statusCode: 422, statusMessage: 'Shopify checkout is unavailable. Please review your cart.' })
    throw createError({ statusCode: 502, statusMessage: 'Shopify checkout is temporarily unavailable. Please retry.' })
  }
})
