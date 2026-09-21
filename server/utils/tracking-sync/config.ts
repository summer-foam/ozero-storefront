export function resolveTrackingSyncConfig(raw: Record<string, unknown>) {
  const truth = (value: unknown) => value === true || value === 'true'
  const enabled = truth(raw.syncEnabled)
  const directory = String(raw.syncDirectory || ''), secret = String(raw.syncSecret || '')
  const fulfillmentIds = [...new Set(String(raw.syncFulfillmentIds || '').split(',').map(id => id.trim()).filter(Boolean))]
  const since = String(raw.syncSince || '')
  const webhookShopDomain = String(raw.syncWebhookShopDomain || '').trim().toLowerCase()
  if (webhookShopDomain && !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(webhookShopDomain)) throw new Error('Invalid tracking webhook shop domain')
  let carrierCodes: Record<string, number> = {}
  try {
    const codes: unknown = typeof raw.carrierCodes === 'string' ? JSON.parse(raw.carrierCodes || '{}') : raw.carrierCodes || {}
    if (!codes || typeof codes !== 'object' || Array.isArray(codes) || Object.values(codes).some(code => !Number.isSafeInteger(code) || Number(code) <= 0)) throw new Error()
    carrierCodes = Object.fromEntries(Object.entries(codes).map(([name, code]) => [name.trim().toLowerCase(), Number(code)]))
  } catch { if (enabled) throw new Error('Invalid tracking carrier configuration') }
  if (enabled && (!truth(raw.syncSingleProcess) || !directory || secret.length < 32 || !String(raw.apiKey || '').trim()
    || fulfillmentIds.some(id => !/^gid:\/\/shopify\/Fulfillment\/\d+$/.test(id)) || fulfillmentIds.length > 100
    || (!fulfillmentIds.length && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(since) || !Number.isFinite(Date.parse(since)))))) throw new Error('Tracking sync requires persistent storage, a secret, single-process confirmation and an explicit rollout boundary')
  return { enabled, directory, secret, fulfillmentIds, since, carrierCodes, webhookShopDomain }
}
export type TrackingSyncConfig = ReturnType<typeof resolveTrackingSyncConfig>
