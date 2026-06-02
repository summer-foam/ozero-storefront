import { fontsConfig } from './config/nuxt-fonts'

const siteUrl = process.env.NUXT_PUBLIC_SITE_URL || 'https://www.ozero.com'
const publicApiBase = process.env.NUXT_PUBLIC_API_BASE || ''
const privateApiBase = process.env.NUXT_API_BASE || publicApiBase

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxt/image',
    '@nuxtjs/seo',
    '@pinia/nuxt',
    '@vueuse/nuxt',
    '@nuxtjs/i18n',
    '@nuxt/scripts'
  ],
  components: [
    {
      path: '../components',
      pathPrefix: false
    }
  ],
  imports: {
    dirs: [
      '../composables',
      '../stores',
      '../utils',
      '../services/api'
    ]
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    apiBase: privateApiBase,
    public: {
      siteUrl,
      apiBase: publicApiBase
    }
  },
  site: {
    name: 'OZERO',
    url: siteUrl
  },
  fonts: fontsConfig,
  i18n: {
    defaultLocale: 'en',
    strategy: 'no_prefix',
    locales: [
      {
        code: 'en',
        name: 'English',
        file: 'en.json'
      }
    ]
  },
  image: {
    domains: ['images.unsplash.com'],
  },
  ogImage: {
    enabled: false
  }
})
