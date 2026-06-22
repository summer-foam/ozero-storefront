/** Display currency defaults. Phase 1 has no FX conversion; per-product
 *  currency comes from the backend. This is the single source for the
 *  fallback currency/locale and the (future) switcher's allow-list. */
export const DEFAULT_CURRENCY = 'USD'
export const DEFAULT_LOCALE = 'en-US'

/** Reserved for the Phase 2 currency switcher. Not enforced on formatting —
 *  formatPrice accepts any valid ISO-4217 code the backend sends. */
export const SUPPORTED_CURRENCIES: readonly string[] = [
  'USD', 'EUR', 'GBP', 'HKD', 'JPY', 'AUD', 'CAD',
]
