import { getShopifySupportContent } from '~~/services/api/shopify-support'
import type { SupportPageKey } from '~~/types/support'

export function useSupportContent(page: SupportPageKey) {
  const storefront = useStorefrontMarket()
  return useAsyncData(
    () => `support:${page}:${storefront.locale.value}`,
    () => getShopifySupportContent(page, storefront.locale.value),
  )
}
