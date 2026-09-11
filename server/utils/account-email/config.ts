import { useRuntimeConfig } from 'nitropack/runtime'
import { join } from 'node:path'
import { createEmailStore } from './storage'
import type { AccountMailConfig } from '../account-mail/transport'

export function accountEmailConfig() {
  const runtime = useRuntimeConfig()
  const config = (runtime as unknown as { accountEmail?: Partial<AccountMailConfig> & { storageDir?: string } }).accountEmail || {}
  return {
    ...config,
    provider: String(config.provider || 'resend'), from: String(config.from || ''),
    storageDir: config.storageDir || (runtime.customerSessionDir ? join(String(runtime.customerSessionDir), 'account-email') : ''),
    secret: String(runtime.customerSessionSecret || ''),
  }
}

export function accountEmailStore() {
  const config = accountEmailConfig()
  return createEmailStore(config.storageDir, config.secret)
}
