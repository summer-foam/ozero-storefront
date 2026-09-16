import { CustomerAuthError } from '../shopify/customer-auth'

const flag = (value: unknown) => value === true || value === 'true'
const clean = (value: unknown) => typeof value === 'string' ? value.trim() : ''
export function resolveRestockConfig(input: Record<string, unknown>, account: { from?: string; resendApiKey?: string; plunkApiUrl?: string; plunkApiKey?: string } = {}) {
  const enabled = flag(input.enabled), sendingEnabled = enabled && flag(input.sendingEnabled)
  const reconcileSeconds = Number(input.reconcileSeconds ?? 7200)
  if (!Number.isFinite(reconcileSeconds) || reconcileSeconds < 1800 || reconcileSeconds > 86400) throw new CustomerAuthError(503, 'Invalid restock reconciliation interval.')
  const from = clean(input.from) || clean(account.from)
  const provider = clean(input.provider) || 'resend'
  const apiUrl = provider === 'plunk' ? clean(input.plunkApiUrl) || clean(account.plunkApiUrl) : ''
  const apiKey = provider === 'plunk' ? clean(input.plunkApiKey) || clean(account.plunkApiKey) : clean(input.resendApiKey) || clean(account.resendApiKey)
  const resendWebhookSecret = clean(input.resendWebhookSecret)
  const plunkWebhookSecret = clean(input.plunkWebhookSecret)
  if (enabled && !flag(input.singleProcess)) throw new CustomerAuthError(503, 'Restock reminders require one configured Node process.')
  const providerReady = provider === 'plunk'
    ? Boolean(apiUrl && apiKey.startsWith('sk_') && plunkWebhookSecret.length >= 24)
    : provider === 'resend' && Boolean(resendWebhookSecret)
  if (sendingEnabled && (!flag(input.senderVerified) || !apiKey || !from || /[\r\n]/.test(from + apiKey)
    || /@resend\.dev\s*>?\s*$/i.test(from) || !providerReady)) {
    throw new CustomerAuthError(503, 'A verified reminder sender and webhook must be configured.')
  }
  return { enabled, sendingEnabled, provider, apiUrl, from, apiKey, resendWebhookSecret, plunkWebhookSecret, reconcileMs: reconcileSeconds * 1000, coalesceMs: 30_000 }
}
