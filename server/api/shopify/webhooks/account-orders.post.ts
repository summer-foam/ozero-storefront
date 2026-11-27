import { defineEventHandler, getHeader, readRawBody } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { customerRouteError } from '~~/server/utils/shopify/customer-session'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { orderRuntime } from '~~/server/utils/account-orders/runtime'
import { verifyOrderWebhook, processOrderWebhook } from '~~/server/utils/account-orders/webhook'
import { matchesShopifyWebhookShop, resolveShopifyWebhookShopDomains } from '~~/server/utils/shopify/webhook-shop'

export default defineEventHandler(async event => {
  try {
    const runtime = useRuntimeConfig(), raw = await readRawBody(event, false)
    if (!raw || raw.length > 2_000_000) throw new CustomerAuthError(400, 'Invalid webhook body.')
    verifyOrderWebhook(raw, getHeader(event, 'x-shopify-hmac-sha256'), String(runtime.shopify.adminClientSecret || ''))
    const { service, config } = orderRuntime()
    const allowedDomains = resolveShopifyWebhookShopDomains({
      shopify: {
        storeDomain: config.storeDomain,
        webhookShopDomain: runtime.shopify?.webhookShopDomain,
      },
      seventeenTrack: runtime.seventeenTrack,
    })
    if (!matchesShopifyWebhookShop(getHeader(event, 'x-shopify-shop-domain'), allowedDomains)) throw new CustomerAuthError(401, 'Invalid webhook shop.')
    return await processOrderWebhook({ directory: String(runtime.accountOrdersDir), eventId: getHeader(event, 'x-shopify-event-id') || '', topic: getHeader(event, 'x-shopify-topic') || '', raw, reconcile: service.reconcileOrder, resolveReturnOrder: service.resolveReturnOrder })
  } catch (error) { return customerRouteError(error) }
})
