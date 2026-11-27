import { defineEventHandler, getHeader, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { readRestockRaw } from '~~/server/utils/restock/routes'
import { customerRouteError } from '~~/server/utils/shopify/customer-session'
import {
  parseShopifyStorefrontSyncEvent,
  processShopifyStorefrontSyncEvent,
} from '~~/server/utils/shopify/sync'
import { resolveShopifyWebhookShopDomains } from '~~/server/utils/shopify/webhook-shop'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  try {
    const runtime = useRuntimeConfig()
    const raw = await readRestockRaw(event, 2_000_000)
    const parsed = parseShopifyStorefrontSyncEvent(
      raw,
      {
        signature: getHeader(event, 'x-shopify-hmac-sha256'),
        shop: getHeader(event, 'x-shopify-shop-domain'),
        topic: getHeader(event, 'x-shopify-topic'),
        eventId: getHeader(event, 'x-shopify-event-id') || getHeader(event, 'x-shopify-webhook-id'),
      },
      {
        secret: String(runtime.shopify?.adminClientSecret ?? ''),
        storeDomain: String(runtime.shopify?.storeDomain ?? ''),
        allowedShopDomains: resolveShopifyWebhookShopDomains(runtime),
      },
    )

    const cloudflare = (runtime.cloudflare ?? {}) as {
      apiToken?: string
      zoneId?: string
      purgeEnabled?: boolean | string
    }

    return await processShopifyStorefrontSyncEvent(parsed, {
      apiToken: String(cloudflare.apiToken ?? ''),
      zoneId: String(cloudflare.zoneId ?? ''),
      purgeEnabled: cloudflare.purgeEnabled,
      siteUrl: String(runtime.public?.siteUrl ?? ''),
    })
  }
  catch (error) {
    return customerRouteError(error)
  }
})
