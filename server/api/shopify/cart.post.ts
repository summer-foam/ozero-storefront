import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import {
  ShopifyConfigurationError,
  ShopifyGraphqlError,
  createConfiguredStorefrontGraphqlClient,
} from '~~/services/shopify/storefront.client'
import { fetchShopifyCart, ShopifyCartMutationError } from '~~/services/shopify/cart'
import {
  parseShopifyCartRequest,
  ShopifyCartInputError,
} from '~~/server/utils/shopify/cart'

function runtimeShopifyConfig(): ShopifyRuntimeConfig {
  const runtime = useRuntimeConfig()
  const shopify = runtime.shopify as Partial<ShopifyRuntimeConfig> | undefined
  return shopify?.storeDomain !== undefined
    ? {
        storeDomain: String(shopify.storeDomain ?? ''),
        storefrontPrivateToken: String(shopify.storefrontPrivateToken ?? ''),
        storefrontApiVersion: String(shopify.storefrontApiVersion ?? ''),
        defaultCurrency: String(shopify.defaultCurrency ?? ''),
        customerAccountClientId: String(shopify.customerAccountClientId ?? ''),
        customerAccountClientSecret: String(shopify.customerAccountClientSecret ?? ''),
        adminApiToken: String(shopify.adminApiToken ?? ''),
      }
    : readShopifyRuntimeConfig(process.env)
}

export default defineEventHandler(async (event) => {
  try {
    const request = parseShopifyCartRequest(await readBody(event))
    const client = createConfiguredStorefrontGraphqlClient(runtimeShopifyConfig())
    setResponseHeader(event, 'cache-control', 'no-store')
    return await fetchShopifyCart(request, client)
  }
  catch (error) {
    if (error instanceof ShopifyCartInputError) {
      throw createError({ statusCode: 400, statusMessage: error.message })
    }
    if (error instanceof ShopifyCartMutationError) {
      throw createError({ statusCode: 422, statusMessage: error.message })
    }
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify cart is not configured' })
    }
    if (error instanceof ShopifyGraphqlError) {
      throw createError({ statusCode: 502, statusMessage: 'Shopify cart is temporarily unavailable' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify cart is temporarily unavailable' })
  }
})
