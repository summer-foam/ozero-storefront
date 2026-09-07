# OZERO i18n market implementation plan

> Implement in the current `feat/i18n-subsite` worktree. Preserve all pre-existing uncommitted work. Use a failing behavior test before each production change.

**Goal:** Deliver US English/USD and Japan Japanese/JPY storefronts on one domain, backed by the unchanged Tarbo HTTP API through a secure same-origin server proxy.

**Architecture:** A typed market registry derives locale, currency, routing, checkout, and SEO decisions. The client sends only a validated internal locale signal to a fixed Nitro proxy; the proxy owns the upstream `currency` header. All backend cache keys are market-scoped. Static UI copy lives in paired English/Japanese catalogs.

**Stack:** Nuxt 4, Vue 3, `@nuxtjs/i18n`, Pinia, Nitro/h3, `$fetch`, Vitest, MSW.

## Task 1: Normalize the market source of truth

**Files:** `config/storefront-markets.ts`, `nuxt.config.ts`, `i18n/i18n.config.ts`, `components/layout/MarketSwitcher.vue`, `composables/useStorefrontMarket.ts`, related unit tests.

1. Add failing tests for five configured markets, exactly two enabled locales, route prefixing, currency derivation, and disabled-market rejection.
2. Replace the current en/ja/ko model with typed US/JP plus disabled GB/MX/CA records.
3. Generate Nuxt locale entries and switcher options from enabled records only.
4. Remove independent currency mutation and make `useCurrency` a compatibility facade over the active market.
5. Run focused config/composable/component tests.

## Task 2: Add the same-origin Tarbo proxy

**Files:** `services/api/client.ts`, `server/api/tarbo/[...path].ts`, `server/utils/tarbo-proxy.ts`, runtime/env examples, proxy tests.

1. Add failing tests for locale validation, USD/JPY injection, forbidden header removal, fixed-base path construction, method/query/body/auth forwarding, and upstream status preservation.
2. Implement pure proxy helpers, then the Nitro route.
3. Point the public browser API base to `/api/tarbo`; keep the HTTP upstream server-only.
4. Add `X-Ozero-Locale` in the standard API client and remove endpoint-specific currency parameters.
5. Run focused API/proxy tests.

## Task 3: Isolate backend data caches

**Files:** dynamic-data composables under `composables/`, account favorites where product data is returned, MSW handlers, tests.

1. Add failing tests showing different locale keys cannot share data.
2. Introduce one market cache-key helper.
3. Apply it to home, announcement, collections, PDP, search/discovery, blog, favorites, and other backend-derived state.
4. Make mocks respond to `X-Ozero-Locale` consistently.
5. Run composable and integration tests.

## Task 4: Complete static copy migration and Japanese catalogs

**Files:** `i18n/locales/en/*.json`, `i18n/locales/ja/*.json`, Vue pages/components, user-facing data/config/utils, `scripts/i18n-check.mjs`, tests.

1. Strengthen the checker with failing fixture tests for enabled-locale parity, blanks, interpolation, broader source scanning, and suspicious identical Japanese strings with an allowlist.
2. Move remaining OZERO interface copy, SEO, accessibility labels, validation, notifications, FAQs, and policies to domain catalogs.
3. Translate the approved English source to natural Japanese; preserve variables and HTML semantics.
4. Convert pure validation utilities to stable error/message keys.
5. Run `pnpm i18n:check` and affected unit tests after each domain batch.

## Task 5: Reconcile the cart across markets

**Files:** `types/cart.ts`, `stores/cart.ts`, `composables/useProductPurchase.ts`, `composables/useCartMarketGuard.ts`, switcher/app integration, tests.

1. Add failing tests for v1 migration, v2 persistence, target-market variant matching, unavailable-line removal, price/currency refresh, atomic success, and network rollback.
2. Persist product slug and stable variant identity on newly added lines.
3. Implement pure reconciliation plus bounded target-PDP loading.
4. Guard switcher navigation and direct cross-market entry; display a localized reconciliation summary.
5. Run cart/store/composable/component tests.

## Task 6: Gate Japanese checkout and localize errors

**Files:** `app/pages/checkout.vue`, checkout components/composables/utils, locale catalogs, tests.

1. Add a failing page test proving Japanese checkout renders unavailable state and invokes no transaction APIs.
2. Gate checkout from the active market registry before initializing checkout calls.
3. Replace hardcoded validation strings with translated message keys.
4. Run checkout tests.

## Task 7: SEO, sitemap, live verification, and documentation

**Files:** SEO composables/pages, sitemap server route, `scripts/api-verify-markets.mjs`, `package.json`, `docs/i18n.md`, `README.md`, tests.

1. Add failing tests that only en-US and ja-JP are advertised and unavailable localized dynamic content is noindex.
2. Implement enabled-market SEO/sitemap filtering.
3. Add a read-only public GET market verification script comparing USD and JPY responses without exposing secrets or calling mutation endpoints.
4. Update operating, deployment, translation, checkout, and legal-review documentation.
5. Run all final quality gates and review the final diff without reverting unrelated user changes.

