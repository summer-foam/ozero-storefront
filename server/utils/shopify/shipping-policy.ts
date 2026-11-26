import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { createShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { buildStorefrontCacheKey, withStorefrontCache } from '~~/server/utils/shopify/storefront-cache'
import {
  mapShopifyDeliveryProfilesToPolicy,
  type ShopifyDeliveryProfile,
} from '~~/services/adapters/shopify-shipping-policy.adapter'
import { fetchShopifyDeliveryProfiles } from '~~/services/shopify/shipping-policy'
import type { ShippingPolicy } from '~~/types/shipping'

export async function readShopifyShippingPolicy(
  config: ShopifyRuntimeConfig,
  countryCode: string,
): Promise<ShippingPolicy> {
  const cacheKey = buildStorefrontCacheKey({
    domain: config.storeDomain,
    endpoint: 'delivery-profiles',
    params: { apiVersion: config.adminApiVersion || '2026-07' },
  })
  const profiles = await withStorefrontCache<ShopifyDeliveryProfile[]>({
    key: cacheKey,
    ttlSeconds: 300,
    tags: ['shipping', 'shop'],
    loader: () => {
      const client = createShopifyAdminClient(config)
      return fetchShopifyDeliveryProfiles(client)
    },
  })
  return mapShopifyDeliveryProfilesToPolicy(profiles, countryCode)
}
