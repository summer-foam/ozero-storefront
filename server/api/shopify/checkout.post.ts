import { createError, defineEventHandler, getHeader, readBody, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { prepareHostedCheckout } from '~~/server/utils/shopify/checkout'
import { parseShopifyCartRequest, ShopifyCartInputError } from '~~/server/utils/shopify/cart'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import { ShopifyCheckoutError } from '~~/services/shopify/checkout'
import { getCustomerSession, withCustomerLock } from '~~/server/utils/shopify/customer-session'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { shopifyBuyerIp } from '~~/server/utils/shopify/buyer-ip'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  setResponseHeader(event, 'Vary', 'Cookie')
  try {
    const body = await readBody(event)
    const request = parseShopifyCartRequest({ operation: 'get', cartId: body?.cartId })
    if (!request.cartId) throw new ShopifyCartInputError('cartId is required.')
    const runtime = useRuntimeConfig()
    const config = runtime.shopify
    if (getHeader(event, 'origin') !== new URL(runtime.public.siteUrl).origin) {
      throw new CustomerAuthError(403, 'Invalid checkout origin.')
    }
    const cartId = request.cartId
    // The deployment uses one Node worker, like customer-session refresh locks.
    // Serialize by cart (not account): logout/login can reuse the same cart.
    return await withCustomerLock(`checkout:${cartId}`, async () => {
      // Re-read AFTER waiting: a queued request may have been logged out.
      const session = await getCustomerSession(event)
      const binding = session?.sessionKey ?? 'guest'
      if (getHeader(event, 'x-ozero-session') !== binding) {
        throw new CustomerAuthError(409, 'Your account changed. Please retry checkout.')
      }
      const buyerIp = shopifyBuyerIp(event, config.buyerIpHeader)
      const result = await prepareHostedCheckout(cartId, config,
        createConfiguredStorefrontGraphqlClient(config, undefined, buyerIp), session?.accessToken ?? null)
      // Logout/callback can revoke this cookie while Shopify is responding.
      const current = await getCustomerSession(event)
      if ((current?.sessionKey ?? 'guest') !== binding) {
        throw new CustomerAuthError(409, 'Your account changed. Please retry checkout.')
      }
      return result
    })
  } catch (error) {
    if (error instanceof CustomerAuthError) throw createError({ statusCode: error.statusCode, statusMessage: error.statusCode === 409 ? 'Your account changed. Please retry checkout.' : 'Unable to verify your checkout session. Please retry.' })
    if (error instanceof ShopifyCartInputError) throw createError({ statusCode: 400, statusMessage: 'Invalid Shopify cart.' })
    if (error instanceof ShopifyConfigurationError) throw createError({ statusCode: 503, statusMessage: 'Shopify checkout is not configured.' })
    if (error instanceof ShopifyCheckoutError) throw createError({ statusCode: 422, statusMessage: 'Shopify checkout is unavailable. Please review your cart.' })
    throw createError({ statusCode: 502, statusMessage: 'Shopify checkout is temporarily unavailable. Please retry.' })
  }
})
