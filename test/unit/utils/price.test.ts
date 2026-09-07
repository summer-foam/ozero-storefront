import { describe, it, expect } from 'vitest'
import {
  formatPrice,
  formatPriceParts,
  getFormatter,
  normalizeCurrencyCode,
  createCurrencyApi,
} from '../../../utils/price'

describe('formatPrice', () => {
  it('formats USD by default', () => {
    expect(formatPrice(1234.5)).toBe('$1,234.50')
  })

  it('respects an explicit currency', () => {
    expect(formatPrice(10, 'EUR')).toBe('€10.00')
  })

  it('formats zero', () => {
    expect(formatPrice(0)).toBe('$0.00')
  })

  it('coerces numeric strings', () => {
    expect(formatPrice('1234.5')).toBe('$1,234.50')
  })

  it('uses per-currency fraction digits (JPY = 0)', () => {
    expect(formatPrice(380, 'JPY')).toBe('¥380')
  })

  it('uses per-currency fraction digits (KWD = 3)', () => {
    const result = formatPrice(10, 'KWD')
    // Intl.NumberFormat may use non-breaking space; accept both variants
    expect(['KWD 10.000', `KWD${String.fromCharCode(160)}10.000`]).toContain(result)
  })

  it('returns the fallback for non-finite input', () => {
    expect(formatPrice(null)).toBe('—')
    expect(formatPrice(undefined)).toBe('—')
    expect(formatPrice(Number.NaN)).toBe('—')
    expect(formatPrice('')).toBe('—')
    expect(formatPrice('abc')).toBe('—')
  })

  it('honours a custom fallback', () => {
    expect(formatPrice(null, 'USD', { fallback: 'N/A' })).toBe('N/A')
  })

  it('degrades gracefully for an invalid ISO-4217 code', () => {
    const result = formatPrice(380, 'ZZZ')
    // Intl.NumberFormat may use non-breaking space; accept both variants
    expect(['ZZZ 380.00', `ZZZ${String.fromCharCode(160)}380.00`]).toContain(result)
  })

  it('normalises lowercase / padded currency codes', () => {
    expect(formatPrice(10, ' eur ')).toBe('€10.00')
  })
})

describe('normalizeCurrencyCode', () => {
  it('upcases and trims', () => {
    expect(normalizeCurrencyCode(' hkd ')).toBe('HKD')
  })
  it('falls back to the default for empty input', () => {
    expect(normalizeCurrencyCode('')).toBe('USD')
    expect(normalizeCurrencyCode(null)).toBe('USD')
  })
})

describe('getFormatter', () => {
  it('memoises the formatter instance per (locale, currency)', () => {
    expect(getFormatter('USD', 'en-US')).toBe(getFormatter('USD', 'en-US'))
  })
})

describe('formatPriceParts', () => {
  it('splits symbol / integer / fraction', () => {
    expect(formatPriceParts(1234.5, 'USD')).toEqual({
      symbol: '$',
      integer: '1,234',
      fraction: '50',
      value: '$1,234.50',
    })
  })
  it('has an empty fraction for zero-decimal currencies', () => {
    const parts = formatPriceParts(380, 'JPY')
    expect(parts.symbol).toBe('¥')
    expect(parts.integer).toBe('380')
    expect(parts.fraction).toBe('')
  })
  it('returns the fallback in the value for bad input', () => {
    expect(formatPriceParts(null)).toEqual({
      symbol: '', integer: '—', fraction: '', value: '—',
    })
  })
})

describe('createCurrencyApi', () => {
  it('format falls back to the ref currency when none is passed', () => {
    const api = createCurrencyApi({ value: 'EUR' })
    expect(api.format(10)).toBe('€10.00')
  })
  it('format honours an explicit override', () => {
    const api = createCurrencyApi({ value: 'EUR' })
    expect(api.format(10, 'USD')).toBe('$10.00')
  })
  it('setCurrency normalises and writes the ref', () => {
    const ref = { value: 'USD' }
    const api = createCurrencyApi(ref)
    api.setCurrency(' jpy ')
    expect(ref.value).toBe('JPY')
  })

  it('formats with the current reactive locale', () => {
    const locale = { value: 'ja-JP' }
    const api = createCurrencyApi({ value: 'JPY' }, locale)

    expect(api.format(1234)).toBe('￥1,234')

    locale.value = 'ko-KR'
    expect(api.format(1234, 'KRW')).toBe('₩1,234')
  })
})
