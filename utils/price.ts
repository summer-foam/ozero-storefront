import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
} from '~~/utils/currency.config'

export type PriceInput = number | string | null | undefined

export interface PriceFormatOptions {
  locale?: string
  /** Returned when `amount` is not a finite number. Default `'—'`. */
  fallback?: string
}

export interface PriceParts {
  /** Currency symbol, e.g. `$`, `HK$`, `¥`. */
  symbol: string
  /** Integer portion incl. group separators, e.g. `1,234`. */
  integer: string
  /** Fraction digits without the decimal separator, e.g. `50`. Empty for
   *  zero-decimal currencies. */
  fraction: string
  /** Full localized string, e.g. `$1,234.50`. */
  value: string
}

export interface CurrencyApi {
  format(amount: PriceInput, currency?: string): string
  formatParts(amount: PriceInput, currency?: string): PriceParts
  setCurrency(code: string): void
}

/** Upper-case + trim; empty → DEFAULT_CURRENCY. */
export function normalizeCurrencyCode(code: string | null | undefined): string {
  return String(code ?? '').trim().toUpperCase() || DEFAULT_CURRENCY
}

/** Coerce mixed backend input to a finite number, or null when unusable. */
function coerceAmount(amount: PriceInput): number | null {
  if (amount == null) return null
  if (typeof amount === 'string') {
    const trimmed = amount.trim()
    if (trimmed === '') return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return Number.isFinite(amount) ? amount : null
}

const formatterCache = new Map<string, Intl.NumberFormat>()

/** Memoised Intl.NumberFormat per (locale, currency). Throws on an invalid
 *  ISO-4217 code (callers catch and degrade). */
export function getFormatter(currency: string, locale: string): Intl.NumberFormat {
  const key = `${locale}:${currency}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency })
    formatterCache.set(key, formatter)
  }
  return formatter
}

export function formatPrice(
  amount: PriceInput,
  currency: string = DEFAULT_CURRENCY,
  options: PriceFormatOptions = {},
): string {
  const { locale = DEFAULT_LOCALE, fallback = '—' } = options
  const value = coerceAmount(amount)
  if (value == null) return fallback
  const code = normalizeCurrencyCode(currency)
  try {
    return getFormatter(code, locale).format(value)
  } catch {
    // Invalid ISO-4217 code → graceful degradation.
    return `${code} ${value.toFixed(2)}`
  }
}

export function formatPriceParts(
  amount: PriceInput,
  currency: string = DEFAULT_CURRENCY,
  options: PriceFormatOptions = {},
): PriceParts {
  const { locale = DEFAULT_LOCALE, fallback = '—' } = options
  const value = coerceAmount(amount)
  if (value == null) return { symbol: '', integer: fallback, fraction: '', value: fallback }
  const code = normalizeCurrencyCode(currency)
  try {
    const formatter = getFormatter(code, locale)
    let symbol = ''
    let integer = ''
    let fraction = ''
    for (const part of formatter.formatToParts(value)) {
      if (part.type === 'currency') symbol += part.value
      else if (part.type === 'integer' || part.type === 'group') integer += part.value
      else if (part.type === 'fraction') fraction += part.value
    }
    return { symbol, integer, fraction, value: formatter.format(value) }
  } catch {
    const degraded = `${code} ${value.toFixed(2)}`
    return { symbol: '', integer: degraded, fraction: '', value: degraded }
  }
}

/** Pure binding factory: wraps a currency ref with format helpers. The ref can
 *  be a Vue ref, a Nuxt cookie ref, or a plain `{ value }` (used in tests). */
export function createCurrencyApi(
  currencyRef: { value: string },
  localeRef: { value: string } = { value: DEFAULT_LOCALE },
): CurrencyApi {
  return {
    format: (amount, currency) => formatPrice(
      amount,
      currency ?? currencyRef.value,
      { locale: localeRef.value },
    ),
    formatParts: (amount, currency) => formatPriceParts(
      amount,
      currency ?? currencyRef.value,
      { locale: localeRef.value },
    ),
    setCurrency: (code) => { currencyRef.value = normalizeCurrencyCode(code) },
  }
}
