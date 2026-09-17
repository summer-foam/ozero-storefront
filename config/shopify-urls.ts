import { normalizeShopifyDomain } from './shopify-runtime'

/** Exact deployment-owned hosts; never trust a caller-provided redirect or wildcard. */
export function trustedShopifyUrl(value: unknown, storeDomain: string, additionalHosts = ''): string | null {
  // Control characters must be rejected in untrusted redirect URLs.
  // eslint-disable-next-line no-control-regex
  if (typeof value !== 'string' || !value || /[\s\\\u0000-\u001f\u007f]/.test(value)) return null
  const isHost = (host: string) => /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(host)
  // Nitro environment overrides may restore the original URL-shaped store setting.
  // Match the existing Storefront client normalization; additional hosts stay strict.
  const hosts = [normalizeShopifyDomain(storeDomain), ...additionalHosts.split(',')]
    .map(host => host.trim().toLowerCase()).filter(isHost)
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !hosts.includes(url.hostname)) return null
    return value
  } catch { return null }
}
