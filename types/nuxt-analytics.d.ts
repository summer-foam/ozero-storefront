import type { AnalyticsRuntime } from '../services/analytics/runtime'
import type { ShopifyPrivacyController } from '../services/analytics/shopify-privacy.client'

declare module '#app' {
  interface NuxtApp { $analytics?: AnalyticsRuntime; $shopifyPrivacy?: ShopifyPrivacyController }
}
declare module 'vue' {
  interface ComponentCustomProperties { $analytics?: AnalyticsRuntime; $shopifyPrivacy?: ShopifyPrivacyController }
}
export {}
