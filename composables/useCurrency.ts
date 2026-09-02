import { createCurrencyApi } from '~~/utils/price'
import { DEFAULT_CURRENCY } from '~~/utils/currency.config'

/**
 * Reactive display currency + formatting helpers.
 * - `currency` is cookie-backed so the choice persists and is SSR-safe.
 *   The value is `DEFAULT_CURRENCY` until a Phase 2 switcher calls `setCurrency`.
 * - `format` / `formatParts` default to `currency.value`; pass a per-product
 *   currency (from the backend adapter) to override.
 */
export function useCurrency() {
  const currency = useCookie<string>('ozero_currency', {
    default: () => DEFAULT_CURRENCY,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
  })

  // Nuxt's test/runtime cookie shim can return an empty value after a cookie
  // has been cleared, bypassing the `default` callback. Keep formatting and
  // the site chrome on the configured currency in that case.
  if (!currency.value) currency.value = DEFAULT_CURRENCY

  return {
    currency,
    ...createCurrencyApi(currency),
  }
}
