import { createRequire } from 'node:module'
import { resolveCaptchaProviders } from './scripts/deploy/captcha-providers.mjs'
import { fontsConfig } from './config/nuxt-fonts'
import { BLOG_SITEMAP_EXCLUDES } from './config/blog'
import { parsePublicMockFlag } from './config/runtime-flags'
import { readShopifyRuntimeConfig } from './config/shopify-runtime'
import { STOREFRONT_COLLECTIONS } from './config/storefront-collections'
import { ENABLED_STOREFRONT_MARKETS, STOREFRONT_I18N_LOCALES } from './config/storefront-markets'

const productionSiteUrls = ['https://ozero.cc', 'https://ozero.com'] as const
const isProduction = process.env.NODE_ENV === 'production'
const siteUrl = process.env.NUXT_PUBLIC_SITE_URL || 'https://ozero.com'
if (isProduction && !productionSiteUrls.some(allowedSiteUrl => allowedSiteUrl === siteUrl)) {
  throw new Error('NUXT_PUBLIC_SITE_URL must be exactly https://ozero.cc or https://ozero.com in production')
}
const shopifyRuntime = readShopifyRuntimeConfig(process.env)
const collectionSitemapUrls = STOREFRONT_COLLECTIONS.map(collection => ({
  loc: `/collections/${collection.slug}`,
  changefreq: 'weekly' as const,
  priority: 0.7 as const,
}))
// Preview fixtures are local only; useMock=false selects Shopify services.
const useMock = parsePublicMockFlag(process.env.NUXT_PUBLIC_USE_MOCK)
const {
  guestOrderCaptchaProvider,
  contactCaptchaProvider,
  newsletterCaptchaProvider,
  loginCaptchaProvider,
} = resolveCaptchaProviders(process.env).providers

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-06-15',
  devtools: { enabled: !isProduction },
  app: {
    head: {
      link: [
        // Preload the global MiSans font so it loads before first paint and
        // minimises the brief fallback-font swap. `crossorigin` is required
        // for font preloads even when same-origin.
        {
          rel: 'preload',
          as: 'font',
          type: 'font/woff2',
          href: '/fonts/MiSans-Latin.woff2',
          crossorigin: ''
        }
      ]
    }
  },
  routeRules: {
    // Every file in these directories has a content hash; retain old versions.
    '/fonts/noto/ja/**': { headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } },
    '/fonts/noto/ko/**': { headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } },
    ...Object.fromEntries(ENABLED_STOREFRONT_MARKETS.filter(market => !market.indexable).flatMap(market =>
      [`/${market.locale}`, `/${market.locale}/**`].map(path => [path, { robots: 'noindex, follow', headers: { 'X-Robots-Tag': 'noindex, follow' } }]),
    )),
    ...Object.fromEntries(ENABLED_STOREFRONT_MARKETS.flatMap(market => {
      const prefix = market.locale === 'en' ? '' : `/${market.locale}`
      return ['cart', 'account', 'shopify', 'checkout', 'orders', 'login', 'register', 'forgot-password'].flatMap(section =>
        [`${prefix}/${section}`, `${prefix}/${section}/**`].map(path => [path, {
          robots: 'noindex, nofollow',
          headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' },
        }]),
      )
    })),
    '/api/shopify/orders/**': { robots: false, headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' } },
    '/collections': { redirect: { to: '/', statusCode: 301 } },
    '/collections/': { redirect: { to: '/', statusCode: 301 } },
    '/ja/collections': { redirect: { to: '/ja', statusCode: 301 } },
    '/ja/collections/': { redirect: { to: '/ja', statusCode: 301 } },
    '/ko/collections': { redirect: { to: '/ko', statusCode: 301 } },
    '/ko/collections/': { redirect: { to: '/ko', statusCode: 301 } }
  },
  nitro: {
    externals: {
      // The renderer imports this lazy subpath at request time. Explicitly trace
      // it so the node-server output includes dist/server.mjs and its imports.
      // Nitro expects a file path here, not a package subpath (Linux builds fail).
      traceInclude: [createRequire(import.meta.url).resolve('unhead/server')]
    }
  },
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxt/image',
    '@nuxtjs/seo',
    '@pinia/nuxt',
    '@vueuse/nuxt',
    '@nuxtjs/i18n',
    '@nuxt/scripts',
    '@nuxt/a11y',
    'nuxt-og-image',
    'nuxt-ai-ready'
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
      '../services/api',
      '../services/mock',
      '../services/adapters'
    ]
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    seventeenTrack: {
      apiKey: '',
      carrierCodes: '',
      syncEnabled: false,
      syncSingleProcess: false,
      syncDirectory: './.data/tracking-sync',
      syncSecret: '',
      syncSince: '',
      syncFulfillmentIds: '',
      syncWebhookShopDomain: '',
    },
    security: {
      rateLimitKey: '',
      trustedClientIpHeader: '',
    },
    restock: {
      enabled: false,
      sendingEnabled: false,
      singleProcess: false,
      senderVerified: false,
      reconcileSeconds: 7200,
      provider: 'resend',
      from: '',
      resendApiKey: '',
      resendWebhookSecret: '',
      plunkApiUrl: '',
      plunkApiKey: '',
      plunkWebhookSecret: '',
    },
    guestOrderCaptchaProvider,
    contactCaptchaProvider,
    newsletterCaptchaProvider,
    loginCaptchaProvider,
    turnstileManagedSecret: '',
    turnstileInvisibleSecret: '',
    turnstileHostnames: '',
    contactClientIpHeader: '',
    contactEmail: {
      provider: '',
      from: '',
      to: '',
      resendApiKey: '',
      httpUrl: '',
      httpToken: '',
      plunkApiUrl: '',
      plunkApiKey: '',
    },
    customerSessionSecret: '',
    customerSessionDir: './.data/customer-sessions',
    accountEmail: {
      storageDir: './.data/account-email',
      provider: 'resend',
      from: '',
      resendApiKey: '',
      httpUrl: '',
      httpToken: '',
      plunkApiUrl: '',
      plunkApiKey: '',
      smtpHost: '',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: '',
      smtpPassword: '',
    },
    accountOrdersDir: './.data/account-orders',
    accountOrdersSecret: '',
    accountOrdersManualFulfillmentVerified: false,
    shopify: shopifyRuntime,
    public: {
      guestOrderCaptchaProvider,
      contactCaptchaProvider,
      newsletterCaptchaProvider,
      loginCaptchaProvider,
      turnstileManagedSiteKey: '',
      turnstileInvisibleSiteKey: '',
      shippingMode: 'fixed',
      shippingFixedFeeCents: 1000,
      shippingIncludeCarrierRates: false,
      shippingFreePolicy: '',
      checkoutKitEnabled: true,
      checkoutKitDebug: false,
      siteUrl,
      useMock,
      analytics: {
        enabled: false,
        environment: 'off',
        gtmId: '',
        allowedHosts: '',
        debug: false,
        itemContractVerified: false,
      },
      shopifyPrivacy: {
        storefrontAccessToken: '',
        checkoutRootDomain: '',
        storefrontRootDomain: '',
      },
      shopifyAppClientId: shopifyRuntime.adminClientId,
      defaultCurrency: shopifyRuntime.defaultCurrency,
    }
  },
  site: {
    name: 'OZERO',
    url: siteUrl,
    // 测试域名和本地环境不参与索引；域名切换时须重新构建。
    indexable: siteUrl === 'https://ozero.com'
  },
  schemaOrg: {
    identity: {
      type: 'Organization',
      name: 'OZERO',
      logo: '/logo/ozero-logo.png'
    }
  },
  fonts: fontsConfig,
  i18n: {
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    baseUrl: siteUrl,
    langDir: 'locales',
    vueI18n: './i18n.config.ts',
    locales: STOREFRONT_I18N_LOCALES,
    detectBrowserLanguage: false
  },
  image: {
    domains: ['images.unsplash.com', 'cdn.shopify.com'],
  },
  sitemap: {
    exclude: [
      ...BLOG_SITEMAP_EXCLUDES,
      ...ENABLED_STOREFRONT_MARKETS.filter(market => !market.indexable).flatMap(market => [`/${market.locale}`, `/${market.locale}/**`]),
      ...ENABLED_STOREFRONT_MARKETS.flatMap(market => {
        const prefix = market.locale === 'en' ? '' : `/${market.locale}`
        return ['cart', 'account', 'shopify', 'checkout', 'orders', 'login', 'register', 'forgot-password'].flatMap(section => [`${prefix}/${section}`, `${prefix}/${section}/**`])
      }),
    ],
    // Known collection routes stay statically visible to sitemap/link-checker;
    // the dynamic server source currently enumerates product detail URLs.
    urls: collectionSitemapUrls,
    // A cold Shopify snapshot may need several cursor pages in each market.
    sources: [['/api/__sitemap__/urls', { timeout: 60000 }]],
  },
  ogImage: {
    enabled: false
  }
})
