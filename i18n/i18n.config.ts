export default defineI18nConfig(() => ({
  legacy: false,
  fallbackLocale: 'en',
  datetimeFormats: {
    en: {
      short: { year: 'numeric', month: 'short', day: 'numeric' },
      long: { year: 'numeric', month: 'long', day: 'numeric' },
    },
    ja: {
      short: { year: 'numeric', month: 'short', day: 'numeric' },
      long: { year: 'numeric', month: 'long', day: 'numeric' },
    },
    ko: {
      short: { year: 'numeric', month: 'short', day: 'numeric' },
      long: { year: 'numeric', month: 'long', day: 'numeric' },
    },
  },
  numberFormats: {
    en: { decimal: { style: 'decimal', maximumFractionDigits: 2 } },
    ja: { decimal: { style: 'decimal', maximumFractionDigits: 2 } },
    ko: { decimal: { style: 'decimal', maximumFractionDigits: 2 } },
  },
}))
