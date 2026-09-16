import { useRuntimeConfig } from 'nitropack/runtime'
import { $fetch } from 'ofetch'
import { createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import { createShopifyAdminClient } from '../shopify/admin'
import { CustomerAuthError } from '../shopify/customer-auth'
import { createRestockStore, createRestockGateway } from './shopify'
import { createRestockService } from './service'
import { createRestockMail } from './mail'
import { createRestockScheduler } from './scheduler'
import { resolveRestockConfig } from './config'
import { createRestockInbox } from './inbox'
import type { RestockStore } from './contracts'

export function restockConfig() {
  const config = useRuntimeConfig()
  return resolveRestockConfig(config.restock as unknown as Record<string, unknown>, config.accountEmail)
}
function createRuntime() {
  const runtime = useRuntimeConfig(), config = restockConfig()
  if (!config.enabled || runtime.public.useMock) throw new CustomerAuthError(503, 'Restock reminders are temporarily unavailable.')
  const admin = createShopifyAdminClient(runtime.shopify)
  const base = createRestockStore(admin)
  const store: RestockStore = { get: base.get, list: base.list, async put(record) { await base.put(record); scheduler.observe(record) } }
  const storefront = createConfiguredStorefrontGraphqlClient(runtime.shopify, (url, options) => $fetch(url, { ...options, retry: 0, timeout: 10_000, redirect: 'error' }))
  const gateway = createRestockGateway(admin, storefront, runtime.public.siteUrl)
  const mail = config.sendingEnabled ? createRestockMail({ provider: config.provider, apiUrl: config.apiUrl, apiKey: config.apiKey, from: config.from }) : { async send(): Promise<{ id: string }> { throw new CustomerAuthError(503, 'Reminder delivery is paused.') } }
  const service = createRestockService({ store, gateway, mail, sendingEnabled: config.sendingEnabled, siteUrl: runtime.public.siteUrl })
  let failureCount = 0
  const scheduler = createRestockScheduler({ store, service, ...config, onError() {
    failureCount++
    // Operational signal only: never log raw provider errors, identifiers or message payloads.
    if (failureCount === 1 || failureCount % 10 === 0) console.warn(`[restock] Background processing needs attention (${failureCount} failures).`)
  } })
  const enqueue = createRestockInbox(store, event => scheduler.observe(event))
  return { enabled: true, config, store, service, scheduler, enqueue }
}
let singleton: ReturnType<typeof createRuntime> | undefined
export function restockRuntime() { return singleton ??= createRuntime() }
