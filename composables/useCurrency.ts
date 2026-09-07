import { createCurrencyApi } from '~~/utils/price'

type LocaleRef = { value: string }

/**
 * Reactive display currency derived from the active storefront market.
 * Locale and currency deliberately cannot be changed independently.
 */
export function useCurrency(localeOverride?: LocaleRef) {
  const storefront = useStorefrontMarket(localeOverride)
  const api = createCurrencyApi(storefront.currency, storefront.language)

  return {
    currency: storefront.currency,
    format: api.format,
    formatParts: api.formatParts,
  }
}
