import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import {
  disabledNewsletterPromotion,
  mapShopifyNewsletterPromotion,
} from '~~/services/adapters/shopify-newsletter-promotion.adapter'
import { fetchShopifyNewsletterPromotion } from '~~/services/shopify/content'
import { createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { NewsletterPromotionConfig } from '~~/types/newsletter'

const PROMOTION_CACHE_TTL_MS = 5 * 60 * 1000
const cache = new Map<string, { value: NewsletterPromotionConfig; expiresAt: number }>()
const inFlight = new Map<string, Promise<NewsletterPromotionConfig>>()

export function clearNewsletterPromotionCache() {
  cache.clear()
  inFlight.clear()
}

/** Fail safe to disabled when Storefront API is unconfigured or unavailable. */
export async function readShopifyNewsletterPromotionEnabled(
  config: ShopifyRuntimeConfig,
  now: () => number = Date.now,
): Promise<boolean> {
  if (!config?.storeDomain || !config.storefrontPrivateToken) return false
  const key = `${config.storeDomain}:${config.storefrontApiVersion || '2026-07'}`
  const cached = cache.get(key)
  if (cached && now() < cached.expiresAt) return cached.value.enabled

  let pending = inFlight.get(key)
  if (!pending) {
    pending = (async () => {
      const client = createConfiguredStorefrontGraphqlClient(config)
      const nodes = await fetchShopifyNewsletterPromotion(client)
      const mapped = mapShopifyNewsletterPromotion(nodes)
      cache.set(key, { value: mapped, expiresAt: now() + PROMOTION_CACHE_TTL_MS })
      return mapped
    })().finally(() => {
      inFlight.delete(key)
    })
    inFlight.set(key, pending)
  }

  try {
    return (await pending).enabled
  }
  catch {
    return disabledNewsletterPromotion().enabled
  }
}
