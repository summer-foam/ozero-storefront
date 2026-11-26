import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { readShippingPolicy } from '~~/config/shipping-policy'
import type { ShippingPolicy } from '~~/types/shipping'

export type ShopifyShippingPolicyReader = (
  config: ShopifyRuntimeConfig,
  countryCode: string,
) => Promise<ShippingPolicy>

/**
 * Resolve the authoritative shipping policy on the server:
 * 1. If the runtime env explicitly enables `dynamic`, honour it immediately.
 * 2. Otherwise, when Shopify Admin credentials are configured, consult the
 *    5-minute cached `deliveryProfiles` policy so dynamic rules in Shopify Admin
 *    automatically unlock `/api/shopify/shipping` without redeploying env vars.
 * 3. Fall back safely to the static env policy if Admin API / `read_shipping`
 *    is unavailable.
 */
export async function resolveServerShippingPolicy(
  publicConfig: Record<string, unknown>,
  shopifyConfig: ShopifyRuntimeConfig,
  countryCode: string,
  reader?: ShopifyShippingPolicyReader,
): Promise<ShippingPolicy> {
  const staticPolicy = readShippingPolicy(publicConfig)
  if (staticPolicy.mode === 'dynamic') return staticPolicy

  const hasAdminCreds = Boolean(
    shopifyConfig.storeDomain
    && (shopifyConfig.adminApiToken || (shopifyConfig.adminClientId && shopifyConfig.adminClientSecret)),
  )
  if (!hasAdminCreds) return staticPolicy

  try {
    const loadPolicy = reader ?? (await import('~~/server/utils/shopify/shipping-policy')).readShopifyShippingPolicy
    return await loadPolicy(shopifyConfig, countryCode)
  }
  catch {
    return staticPolicy
  }
}
