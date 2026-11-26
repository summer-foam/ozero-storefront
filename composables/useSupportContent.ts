import { getShopifySupportContent } from '~~/services/api/shopify-support'
import type { SupportPageKey } from '~~/types/support'

export function useSupportContent(page: SupportPageKey) {
  const storefront = useStorefrontMarket()
  return useAsyncData(
    () => storefront.cacheKey(`support:${page}`),
    () => getShopifySupportContent(page, { country: storefront.countryCode.value, language: storefront.language.value }),
    { watch: [storefront.market] },
  )
}
