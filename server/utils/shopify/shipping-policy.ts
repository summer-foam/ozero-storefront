import { defineCachedFunction } from 'nitropack/runtime'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { createShopifyAdminClient } from '~~/server/utils/shopify/admin'
import {
  mapShopifyDeliveryProfilesToPolicy,
  type ShopifyDeliveryProfile,
} from '~~/services/adapters/shopify-shipping-policy.adapter'
import { fetchShopifyDeliveryProfiles } from '~~/services/shopify/shipping-policy'
import type { ShippingPolicy } from '~~/types/shipping'

const cachedDeliveryProfiles = defineCachedFunction(
  async (config: ShopifyRuntimeConfig, _cacheKey: string): Promise<ShopifyDeliveryProfile[]> => {
    const client = createShopifyAdminClient(config)
    return fetchShopifyDeliveryProfiles(client)
  },
  { name: 'shopify-delivery-profiles-v1', maxAge: 300, swr: false },
)

export async function readShopifyShippingPolicy(
  config: ShopifyRuntimeConfig,
  countryCode: string,
): Promise<ShippingPolicy> {
  const key = `${config.storeDomain}:${config.adminApiVersion || '2026-07'}`
  const profiles = await cachedDeliveryProfiles(config, key)
  return mapShopifyDeliveryProfilesToPolicy(profiles, countryCode)
}
