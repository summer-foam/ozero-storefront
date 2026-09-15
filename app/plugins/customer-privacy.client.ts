import {
  createShopifyPrivacyController,
  ShopifyPrivacyConfigurationError,
} from '~~/services/analytics/shopify-privacy.client'

interface PrivacyRuntimeConfig {
  storefrontAccessToken?: string
  checkoutRootDomain?: string
  storefrontRootDomain?: string
}

export default defineNuxtPlugin({
  name: 'customer-privacy',
  setup(nuxtApp) {
    const publicConfig = useRuntimeConfig().public as unknown as { shopifyPrivacy?: PrivacyRuntimeConfig }
    const config = publicConfig.shopifyPrivacy ?? {}
    const controller = createShopifyPrivacyController({
      storefrontAccessToken: config.storefrontAccessToken ?? '',
      checkoutRootDomain: config.checkoutRootDomain ?? '',
      storefrontRootDomain: config.storefrontRootDomain ?? '',
    }, {
      getLocale: () => {
        if (/^\/ja(?:\/|$)/.test(window.location.pathname)) return 'ja'
        return document.documentElement.lang.split('-')[0] || 'en'
      },
    })
    nuxtApp.provide('shopifyPrivacy', controller)
    nuxtApp.vueApp.onUnmount(() => controller.dispose())

    onNuxtReady(() => {
      void controller.initialize().catch((error) => {
        if (error instanceof ShopifyPrivacyConfigurationError) console.warn(error.message)
        // Consent stays unknown and shopping remains usable. The footer action can retry.
      })
    })
    import.meta.hot?.dispose(() => controller.dispose())
  },
})
