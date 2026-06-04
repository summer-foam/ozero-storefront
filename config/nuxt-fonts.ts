import type { NuxtConfig } from 'nuxt/schema'

const remoteFontProvidersDisabled =
  process.env.NUXT_DISABLE_REMOTE_FONT_PROVIDERS === 'true' ||
  (process.env.NUXT_DISABLE_REMOTE_FONT_PROVIDERS !== 'false' && process.env.NODE_ENV !== 'production')

export const fontsConfig: NuxtConfig['fonts'] = remoteFontProvidersDisabled
  ? {
      providers: {
        google: false,
        googleicons: false
      }
    }
  : {}
