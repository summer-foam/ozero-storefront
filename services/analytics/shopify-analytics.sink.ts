import { getClientBrowserParameters, sendShopifyAnalytics } from '@shopify/hydrogen-react/analytics'
import type { ClientBrowserParameters, ShopifyAnalytics } from '@shopify/hydrogen-react/analytics-types'
import { toShopifyAnalyticsEvents } from '~~/services/adapters/shopify-analytics.adapter'
import { syncShopifyAttributionCookies } from '~~/services/analytics/shopify-cookies.client'
import type { AnalyticsContext, AnalyticsEvent, AnalyticsSink, PrivacyPermissions } from '~~/types/analytics'

export interface ShopifyAnalyticsSinkOptions {
  enabled: boolean
  getShopId: () => string
  storefrontId?: string
  shopDomain?: string
  storefrontRootDomain?: string
  getContext: () => AnalyticsContext
  getPermissions: () => PrivacyPermissions
  getCurrency: () => string
  getCartId: () => string | null
  send?: (event: ShopifyAnalytics, shopDomain?: string) => Promise<void>
  readBrowserParameters?: () => ClientBrowserParameters
}

export function createShopifyAnalyticsSink(options: ShopifyAnalyticsSinkOptions): AnalyticsSink {
  const dispatch = options.send ?? sendShopifyAnalytics
  const readBrowser = options.readBrowserParameters ?? getClientBrowserParameters
  const shopDomain = options.shopDomain?.trim() || undefined

  return {
    async send(event: AnalyticsEvent) {
      if (!options.enabled) return
      const permissions = options.getPermissions()
      if (!permissions.ready || !permissions.analytics) return
      const shopId = options.getShopId().trim()
      if (!shopId) return

      const tokens = syncShopifyAttributionCookies({
        allowed: true,
        storefrontRootDomain: options.storefrontRootDomain,
      })

      const browser = readBrowser()
      const mergedBrowser: ClientBrowserParameters = {
        ...browser,
        uniqueToken: browser.uniqueToken || tokens.uniqueToken,
        visitToken: browser.visitToken || tokens.visitToken,
      }

      const shopifyEvents = toShopifyAnalyticsEvents(
        { name: event.name, params: event.payload },
        {
          shopId,
          storefrontId: options.storefrontId,
          currency: options.getCurrency(),
          cartId: options.getCartId(),
          context: options.getContext(),
          permissions,
          browser: mergedBrowser,
        },
      )

      for (const payload of shopifyEvents) {
        await dispatch(payload, shopDomain)
      }
    },
  }
}
