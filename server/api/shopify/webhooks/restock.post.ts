import { defineEventHandler, getHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { restockRuntime } from '~~/server/utils/restock/runtime'
import { parseShopifyRestockEvent } from '~~/server/utils/restock/webhook'
import { readRestockRaw } from '~~/server/utils/restock/routes'
import { customerRouteError } from '~~/server/utils/shopify/customer-session'
import { resolveShopifyWebhookShopDomains } from '~~/server/utils/shopify/webhook-shop'
export default defineEventHandler(async event => {
  try {
    const config = useRuntimeConfig()
    const raw = await readRestockRaw(event, 2_000_000)
    const record = parseShopifyRestockEvent(raw, { signature: getHeader(event, 'x-shopify-hmac-sha256'), shop: getHeader(event, 'x-shopify-shop-domain'), topic: getHeader(event, 'x-shopify-topic'), eventId: getHeader(event, 'x-shopify-event-id') || getHeader(event, 'x-shopify-webhook-id') }, { secret: config.shopify.adminClientSecret, storeDomain: config.shopify.storeDomain, allowedShopDomains: resolveShopifyWebhookShopDomains(config) })
    await restockRuntime().enqueue(record)
    return { ok: true }
  } catch (error) { return customerRouteError(error) }
})
