import { createCurrencyApi } from '~~/utils/price'
import { DEFAULT_CURRENCY } from '~~/utils/currency.config'

/**
 * Reactive display currency + formatting helpers.
 * - The visible currency defaults to `DEFAULT_CURRENCY` until a Phase 2 switcher
 *   calls `setCurrency`.
 * - Currency persistence is treated as a preferences cookie. Without preferences
 *   consent, the selected value is kept for the current client session only.
 * - `format` / `formatParts` default to `currency.value`; pass a per-product
 *   currency (from the backend adapter) to override.
 */
export function useCurrency() {
  const { hasConsent } = useCookieConsent()
  const persistedCurrency = useCookie<string | null>('ozero_currency', {
    default: () => null,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
  })
  const currency = ref(persistedCurrency.value || DEFAULT_CURRENCY)
  const api = createCurrencyApi(currency)

  function setCurrency(code: string) {
    api.setCurrency(code)
    if (hasConsent('preferences')) {
      persistedCurrency.value = currency.value
    }
  }

  return {
    currency,
    format: api.format,
    formatParts: api.formatParts,
    setCurrency,
  }
}
