import { defineEventHandler, getHeader } from 'h3'
import { restockConfig, restockRuntime } from '~~/server/utils/restock/runtime'
import { parseResendRestockEvent } from '~~/server/utils/restock/webhook'
import { readRestockRaw } from '~~/server/utils/restock/routes'
import { customerRouteError } from '~~/server/utils/shopify/customer-session'
export default defineEventHandler(async event => {
  try {
    const raw = await readRestockRaw(event, 256_000)
    const record = parseResendRestockEvent(raw, { id: getHeader(event, 'svix-id'), timestamp: getHeader(event, 'svix-timestamp'), signature: getHeader(event, 'svix-signature') }, restockConfig().resendWebhookSecret)
    await restockRuntime().enqueue(record)
    return { ok: true }
  } catch (error) { return customerRouteError(error) }
})
