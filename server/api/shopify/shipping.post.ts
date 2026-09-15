import { createError, defineEventHandler, readBody, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { readShippingPolicy } from '~~/config/shipping-policy'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import { parseShippingQuoteRequest, quoteShopifyShipping } from '~~/services/shopify/shipping'
import { unavailableShipping } from '~~/services/adapters/shopify-shipping.adapter'
import { ShopifyCartInputError } from '~~/server/utils/shopify/cart'
import { ShopifyCartContextError } from '~~/server/utils/shopify/cart-context'
import { ShopifyCartMutationError } from '~~/services/shopify/cart'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  try {
    const runtime = useRuntimeConfig()
    const policy = readShippingPolicy(runtime.public)
    if (policy.mode !== 'dynamic') return { cart: null, estimate: unavailableShipping('disabled') }
    const request = parseShippingQuoteRequest(await readBody(event))
    const config = runtime.shopify as ShopifyRuntimeConfig | undefined
    const client = createConfiguredStorefrontGraphqlClient(config?.storeDomain !== undefined ? config : readShopifyRuntimeConfig(process.env))
    return await quoteShopifyShipping(request, client, policy.includeCarrierRates)
  } catch (error) {
    // Shopify/fetch errors can contain addresses and cart secrets: never forward them.
    if (error instanceof ShopifyCartInputError) throw createError({ statusCode: 400, statusMessage: 'Invalid shipping quotation request.' })
    if (error instanceof ShopifyCartContextError || error instanceof ShopifyCartMutationError) throw createError({ statusCode: 409, statusMessage: 'Your cart changed. Please refresh your cart.', data: { code: 'CART_MARKET_CHANGED' } })
    throw createError({ statusCode: 502, statusMessage: 'Shipping quotation is temporarily unavailable.' })
  }
})
