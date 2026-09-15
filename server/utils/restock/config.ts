import { CustomerAuthError } from '../shopify/customer-auth'

const flag = (value: unknown) => value === true || value === 'true'
const clean = (value: unknown) => typeof value === 'string' ? value.trim() : ''
export function resolveRestockConfig(input: Record<string, unknown>, account: { from?: string; resendApiKey?: string } = {}) {
  const enabled = flag(input.enabled), sendingEnabled = enabled && flag(input.sendingEnabled)
  const reconcileSeconds = Number(input.reconcileSeconds ?? 7200)
  if (!Number.isFinite(reconcileSeconds) || reconcileSeconds < 1800 || reconcileSeconds > 86400) throw new CustomerAuthError(503, 'Invalid restock reconciliation interval.')
  const from = clean(input.from) || clean(account.from)
  const apiKey = clean(input.resendApiKey) || clean(account.resendApiKey)
  const resendWebhookSecret = clean(input.resendWebhookSecret)
  if (enabled && !flag(input.singleProcess)) throw new CustomerAuthError(503, 'Restock reminders require one configured Node process.')
  if (sendingEnabled && (!flag(input.senderVerified) || !apiKey || !from || /[\r\n]/.test(from + apiKey) || /@resend\.dev\s*>?\s*$/i.test(from) || !resendWebhookSecret)) {
    throw new CustomerAuthError(503, 'A verified reminder sender and webhook must be configured.')
  }
  return { enabled, sendingEnabled, from, apiKey, resendWebhookSecret, reconcileMs: reconcileSeconds * 1000, coalesceMs: 30_000 }
}
