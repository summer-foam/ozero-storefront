import { createError, defineEventHandler, getHeader, readBody, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { prepareHostedCheckout } from '~~/server/utils/shopify/checkout'
import { parseShopifyCartRequest, ShopifyCartInputError } from '~~/server/utils/shopify/cart'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import { ShopifyCheckoutError } from '~~/services/shopify/checkout'
import { getCustomerSession } from '~~/server/utils/shopify/customer-session'
import { withShopifyCartLock } from '~~/server/utils/shopify/cart-lock'
import { ShopifyCartMutationError } from '~~/services/shopify/cart'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { shopifyBuyerIp } from '~~/server/utils/shopify/buyer-ip'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  setResponseHeader(event, 'Vary', 'Cookie')
  try {
    const body = await readBody(event)
    const request = parseShopifyCartRequest({ operation: 'get', cartId: body?.cartId, country: body?.country, language: body?.language })
    if (!request.cartId) throw new ShopifyCartInputError('cartId is required.')
    const runtime = useRuntimeConfig()
    const config = runtime.shopify
    if (getHeader(event, 'origin') !== new URL(runtime.public.siteUrl).origin) {
      throw new CustomerAuthError(403, 'Invalid checkout origin.')
    }
    const cartId = request.cartId
    // Shared with every cart request; process-local, not a multi-instance lock.
    return await withShopifyCartLock(cartId, async () => {
      // Re-read AFTER waiting: a queued request may have been logged out.
      const session = await getCustomerSession(event)
      const binding = session?.sessionKey ?? 'guest'
      if (getHeader(event, 'x-ozero-session') !== binding) {
        throw new CustomerAuthError(409, 'Your account changed. Please retry checkout.')
      }
      const buyerIp = shopifyBuyerIp(event, config.buyerIpHeader)
      const result = await prepareHostedCheckout(cartId, config,
        createConfiguredStorefrontGraphqlClient(config, undefined, buyerIp), session?.accessToken ?? null,
        { country: request.country!, language: request.language! })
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
    if (error instanceof ShopifyCartMutationError) throw createError({ statusCode: 422, statusMessage: 'Shopify rejected the cart change.', data: { userErrors: error.userErrors, warnings: error.warnings } })
    throw createError({ statusCode: 502, statusMessage: 'Shopify checkout is temporarily unavailable. Please retry.' })
  }
})
