import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { useRuntimeConfig } from 'nitropack/runtime'
import { resolveTrackingSyncConfig } from './config'
import { createTrackingSyncStore } from './store'
import { createTrackingGateway } from './shopify'
import { createTrackingSyncService } from './service'
import { createTrackingScheduler } from './scheduler'
import { createShopifyAdminClient } from '../shopify/admin'
import { sharedSeventeenTrackClient } from '../seventeen-track/shared'
import { createTrackingWebhookHandlers } from './webhook'

export function trackingSyncEnabled() {
  const runtime = useRuntimeConfig()
  return !runtime.public.useMock && (runtime.seventeenTrack.syncEnabled === true || String(runtime.seventeenTrack.syncEnabled) === 'true')
}
function createRuntime() {
  const raw = useRuntimeConfig(), config = resolveTrackingSyncConfig(raw.seventeenTrack as unknown as Record<string, unknown>)
  if (!config.enabled || raw.public.useMock || !raw.shopify.adminClientSecret) throw new Error('Tracking synchronization is not configured')
  const namespace = createHash('sha256').update(raw.shopify.storeDomain).digest('hex')
  const store = createTrackingSyncStore(join(config.directory, namespace), config.secret)
  let failures = 0
  const onError = () => { failures++; if (failures === 1 || failures % 10 === 0) console.warn(`[tracking-sync] Background work needs attention (${failures} failures).`) }
  const service = createTrackingSyncService({ store, config, gateway: createTrackingGateway(createShopifyAdminClient(raw.shopify)), request: sharedSeventeenTrackClient(raw.seventeenTrack.apiKey), onError })
  const scheduler = createTrackingScheduler(service.tick, onError)
  return { service, scheduler, store }
}
let singleton: ReturnType<typeof createRuntime> | undefined
export function trackingSyncRuntime() { return singleton ??= createRuntime() }
export const trackingWebhookHandlers = createTrackingWebhookHandlers(() => {
  const raw = useRuntimeConfig(), enabled = trackingSyncEnabled()
  const config = resolveTrackingSyncConfig(raw.seventeenTrack as unknown as Record<string, unknown>)
  return {
    enabled, apiKey: raw.seventeenTrack.apiKey, shopDomain: config.webhookShopDomain || raw.shopify.storeDomain, shopSecret: raw.shopify.adminClientSecret,
    enqueueFulfillment: (id: string) => trackingSyncRuntime().service.enqueueFulfillment(id),
    enqueueSignal: (signal) => trackingSyncRuntime().service.enqueueSignal(signal),
  }
})
