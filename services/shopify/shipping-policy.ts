import {
  mapShopifyDeliveryProfilesToPolicy,
  type ShopifyDeliveryProfile,
} from '~~/services/adapters/shopify-shipping-policy.adapter'
import type { ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import type { ShippingPolicy } from '~~/types/shipping'

export const SHOPIFY_DELIVERY_PROFILES_QUERY = `query StorefrontDeliveryProfiles {
  deliveryProfiles(first: 10) {
    nodes {
      id
      name
      default
      profileItems(first: 1) {
        nodes { id }
      }
      profileLocationGroups {
        locationGroupZones(first: 30) {
          nodes {
            zone {
              id
              name
              countries {
                code {
                  countryCode
                  restOfWorld
                }
              }
            }
            methodDefinitions(first: 20) {
              nodes {
                id
                name
                active
                rateProvider {
                  __typename
                  ... on DeliveryRateDefinition {
                    price {
                      amount
                      currencyCode
                    }
                  }
                  ... on DeliveryParticipant {
                    id
                  }
                }
                methodConditions {
                  field
                  operator
                  conditionCriteria {
                    __typename
                    ... on MoneyV2 {
                      amount
                      currencyCode
                    }
                    ... on Weight {
                      value
                      unit
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}`

interface DeliveryProfilesPayload {
  deliveryProfiles?: {
    nodes?: ShopifyDeliveryProfile[] | null
  } | null
}

export async function fetchShopifyDeliveryProfiles(
  client: ShopifyAdminClient,
): Promise<ShopifyDeliveryProfile[]> {
  const payload = await client.request<DeliveryProfilesPayload>(SHOPIFY_DELIVERY_PROFILES_QUERY)
  if (!Array.isArray(payload.deliveryProfiles?.nodes)) {
    throw new Error('Invalid Shopify delivery profiles response')
  }
  return payload.deliveryProfiles.nodes
}

export async function fetchShopifyShippingPolicy(
  client: ShopifyAdminClient,
  countryCode: string,
): Promise<ShippingPolicy> {
  const profiles = await fetchShopifyDeliveryProfiles(client)
  return mapShopifyDeliveryProfilesToPolicy(profiles, countryCode)
}
