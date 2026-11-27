const MYSHOPIFY_DOMAIN_PATTERN = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/

export function normalizeShopifyWebhookShopDomain(value: unknown): string {
  const normalized = String(value ?? '').trim().toLowerCase()
  return MYSHOPIFY_DOMAIN_PATTERN.test(normalized) ? normalized : ''
}

export interface ShopifyWebhookShopRuntime {
  shopify?: {
    storeDomain?: unknown
    webhookShopDomain?: unknown
  }
  seventeenTrack?: {
    syncWebhookShopDomain?: unknown
  }
}

export function resolveShopifyWebhookShopDomains(runtime: ShopifyWebhookShopRuntime): string[] {
  const candidates = [
    runtime.shopify?.webhookShopDomain,
    runtime.seventeenTrack?.syncWebhookShopDomain,
    runtime.shopify?.storeDomain,
  ]
  const domains: string[] = []
  for (const candidate of candidates) {
    const normalized = normalizeShopifyWebhookShopDomain(candidate)
    if (normalized && !domains.includes(normalized)) {
      domains.push(normalized)
    }
  }
  return domains
}

export function matchesShopifyWebhookShop(
  receivedShop: unknown,
  allowed: string | readonly string[],
): boolean {
  const normalizedReceived = normalizeShopifyWebhookShopDomain(receivedShop)
  if (!normalizedReceived) return false
  const list = typeof allowed === 'string' ? [allowed] : allowed
  for (const domain of list) {
    const normalizedAllowed = normalizeShopifyWebhookShopDomain(domain)
    if (normalizedAllowed && normalizedAllowed === normalizedReceived) {
      return true
    }
  }
  return false
}
