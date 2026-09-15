import { afterEach, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'

afterEach(() => vi.unstubAllGlobals())

it('formats Korean dates through the Korean locale instead of falling back to English', async () => {
  vi.stubGlobal('defineI18nConfig', (factory: () => unknown) => factory)
  const factory = (await import('../../../i18n/i18n.config')).default
  const options = await factory({} as never)
  const i18n = createI18n({ ...options, legacy: false, locale: 'ko' })
  expect(i18n.global.d(new Date(2026, 8, 14, 12), 'short', 'ko')).toBe('2026년 9월 14일')
  expect(options.numberFormats?.ko?.decimal).toEqual({ style: 'decimal', maximumFractionDigits: 2 })
})
