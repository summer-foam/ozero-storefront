import { defineEventHandler, getHeader } from 'h3'
import { restockConfig, restockRuntime } from '~~/server/utils/restock/runtime'
import { readRestockRaw } from '~~/server/utils/restock/routes'
import { parsePlunkRestockEvent } from '~~/server/utils/restock/webhook'
import { customerRouteError } from '~~/server/utils/shopify/customer-session'

export default defineEventHandler(async event => {
  try {
    const raw = await readRestockRaw(event, 256_000)
    const record = parsePlunkRestockEvent(raw, getHeader(event, 'authorization'), restockConfig().plunkWebhookSecret)
    await restockRuntime().enqueue(record)
    return { ok: true }
  } catch (error) { return customerRouteError(error) }
})
