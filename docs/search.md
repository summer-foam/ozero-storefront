# Storefront search

Search provides submitted product search and shared recommendations. With `NUXT_PUBLIC_USE_MOCK=false`, results use the configured Shopify Storefront API; mock mode keeps the local Tarbo-shaped fixtures. Pages consume stable product/search types. Shopify popular terms currently remain empty: a maintainable source, typeahead, and `predictiveSearch` are deferred.

All Phase 1 search surfaces describe the currently supported product scope as “Find OZERO products.” Collection and blog-result copy stays deferred until those result types are actually rendered.

## Routes and submit-only behavior

- `/search` is the landing page. It renders the search form and discovery data, and calls `useSearchDiscovery` for popular terms and recommendations.
- `/search/{keyword}` is the result route. Both the landing form and the result-page form use `buildSearchPath`: blank input returns to `/search`; a non-blank term is trimmed, URI-encoded, and navigated to `/search/{keyword}`.
- Product search is submit-only. Typing does not call the product-search endpoint; a discovery-term click follows the same submit navigation path. The result page reads the route keyword and then loads results.
- The optional `page` query is normalized and drives pagination. “Load more” preserves unrelated query parameters. Shopify direct-link restoration is capped at 50 pages and stops earlier at `hasNextPage=false`; interactive loading can continue beyond 50 pages. The legacy/mock branch retains its overall 50-page bound.

## Global search drawer

`components/search/SearchModal.vue` retains its historical component name but renders a right-side `USlideover` rather than a centered modal. Desktop content is capped at 560px; narrow viewports use the full available width. The drawer provides the overlay, Escape/outside-click dismissal, focus containment, and document scroll locking supplied by Nuxt UI.

The drawer is split into two regions:

- A fixed top search form contains the labelled product input, an icon submit action, and a 48px close target. Opening focus moves to the close button instead of the input, keeping keyboard focus inside the drawer without triggering an unwanted mobile keyboard or conflicting with the desktop header trigger.
- An independently scrolling discovery body renders up to six touch-sized popular-search chips followed by four recommended products in a two-column grid. Loading uses four pill skeletons for popular terms plus four product skeletons; a discovery failure replaces the content with a stable message and inline Retry action.

Submitting the form or selecting a popular term closes the drawer, clears its local keyword, and follows `buildSearchPath()` to the dedicated result route. Recommended cards continue to navigate directly to their product pages, while emitting a navigation event so the global drawer closes and clears its local keyword before the route is revealed.

`SearchResults.vue` keeps result retrieval on the dedicated page. It renders an explicit four-column desktop collection grid, separates the result count from the grid with a section header, distinguishes initial loading from append loading in its live announcement, and preserves existing products when an append retry is needed. Successful empty searches place shared discovery recommendations below the empty-state message instead of constraining them inside the centered empty-state action area.

## Backend request contracts

### Shopify (non-mock)

`searchShopifyProducts` calls `GET /api/shopify/catalog` with `operation=search`, `query`, `first=12`, and (after the first page) `after`. Country and language are forwarded through `@inContext`; tokens remain server-side. The GraphQL search is restricted to `types: [PRODUCT]` and returns `nodes`, `totalCount`, and cursor `pageInfo`.

`ShopifyCatalogSearchResult` / `ShopifySearchResponse` carry `{ products, totalCount, pageInfo }`. The total is Shopify's search total for the same query and market, never `products.length` or the Admin catalog count. Invalid/missing totals raise a local search failure rather than silently displaying a fabricated zero. Product card fields continue through the Shopify adapter.

The result header shows the total and the list footer shows “Loaded X of Y products”. X counts unique rendered products. Counts and loading announcements use the locale catalog. Pagination termination uses `hasNextPage`, independently of the count.

References: [Storefront search](https://shopify.dev/docs/api/storefront/2026-07/queries/search), [search connection](https://shopify.dev/docs/api/storefront/2026-07/connections/SearchResultItemConnection).

### Legacy request shape and mock fixtures

Product results use `POST /api/Search/GetSearchDataSource` through the `searchProducts` method returned by `createSearchApi()`:

```ts
{
  keyWord: string
  pageIndex: number // 1-indexed
  pageSize: number // Phase 1: 12
}
```

The selected currency is sent as the `currency` request header. Discovery data uses `GET /api/Search/GetSearchProductDataSourceList`, also with the `currency` header. The API wrapper preserves these endpoint names and request fields exactly.

`createSearchApi()` reads Nuxt runtime config and creates the shared API client synchronously while its consuming composable is still in setup. Its returned async methods close over those dependencies and do not call Nuxt composables when a later Promise microtask, retry, or page-accumulation loop runs. Mock mode is captured at the same time and does not create an unused network client.

## Composable responsibilities

`useSearchDiscovery` owns shared discovery data. It synchronously creates its search API during setup, then loads popular `words` and recommended products from delayed UI actions without depending on an active Nuxt context. Results are cached for ten minutes per normalized currency, and changing currency automatically loads the matching cache entry or endpoint data. Expired content remains visible during background refresh; a failed background refresh preserves that content, while an initial failure exposes the stable error and Retry action. Concurrent same-currency loads share one in-flight promise stored on the current Nuxt app instance, keeping SSR requests isolated while avoiding duplicate client-session requests.

The search drawer keeps recommendations in a compact 2×2 grid. In compact mode, `SearchDiscovery` caps each image area between `8rem` and `10rem` using `20dvh`, fits the complete product image inside that area, limits titles to two lines, and tightens section/grid spacing. This keeps all four recommended cards visible at the 1366×768 laptop target while leaving the full search-page card proportions unchanged. Loading skeletons receive the same compact sizing to prevent layout shifts.

`SearchDiscovery` treats loading, error, and resolved content as mutually exclusive states. Popular terms and recommendations render independently when only one dataset is available, and a resolved response with neither dataset renders no discovery shell. The adapter accepts only string terms, trims them, and removes case-insensitive duplicates while preserving backend order. The drawer displays at most six terms and full-width discovery displays at most ten, preventing oversized backend responses from distorting the layout.

On the keyword result route, the empty-result discovery watcher still starts after the page mounts. A page-level unsettled-request flag makes the server render the same discovery skeleton state that the client initially hydrates, then keeps that feedback visible until `loadDiscovery()` settles even if composable pending propagation has not rendered yet. This avoids both an empty-content flash and hydration mismatch when an empty result URL is opened directly.

`useSearchResults` selects `useShopifySearchResults` before initializing the legacy API when mock mode is disabled. The Shopify composable owns a page-local cursor ledger, serialized by `useAsyncData` for hydration. Each successful page is retained; clicking Load more requests only the next 12 products. Back/forward within that page instance reuses successful pages and renders only the requested depth. Refresh/direct navigation restores the cursor chain sequentially, up to the initial 50-page bound. Hydration restores the serialized ledger without fetching the first page again.

The request identity includes normalized keyword, country, language, and currency. Changing it resets pagination to page 1 and hides old results. Each request captures its market context before awaiting; generation checks prevent stale responses from updating the active ledger, including after disposal. In-flight navigation/loading prevents duplicate Load more and Retry actions.

An append failure preserves successful pages, their total and cursor. Retry resumes at the failed cursor, including during deep-link restoration; it does not refetch successful pages. A missing/non-advancing next cursor becomes a retryable error instead of an endless pagination loop. Product IDs (slug fallback) deduplicate overlapping pages without changing the server-reported total.

The mock branch still creates its API synchronously, restores pages 1 through the bounded depth, maps Tarbo-shaped responses, and exposes counts/event ID/typed `blogPosts`. Opening `?page=2` directly restores the 12+3 mock fixture. Its existing retention/error behavior remains covered separately.

## Response compatibility and blog contamination

The search adapter accepts both product collections used by backend variants: `models.productModels` and `models.models`. It combines them and removes duplicate products by ID (or slug fallback).

Blog data is read only from `blogModels.models`. Entries without a non-empty title are discarded and mapped to `BlogPostSummary`. Product-shaped fields that can appear under `blogModels` are not treated as blog posts; this prevents blog contamination of the product or blog result arrays.

## Mock mode and currency

When `config.public.useMock` is enabled, both API functions avoid the network. Discovery uses `services/mocks/search-discovery.fixture.json`, while submitted product searches use the dedicated `services/mocks/search-results.fixture.json`. The search fixture contains 15 products and supports the discovery terms `winter gloves`, `work gloves`, `touchscreen gloves`, and `ski gloves` through each product's name, key name, or labels. The local API applies the requested page and page size, so a broad `glove` search previews the normal 12-item first page and a 3-item second page. Mock product responses include an empty blog page and `eventId: "mock-search"`.

Both submitted-result and discovery fixture images reference files under `public/generated/`. Non-mock search requires the server-side Shopify store domain, Storefront token and API version configured in env. Tarbo API settings remain relevant to the other legacy integrations, not Shopify search results.

Legacy requests use the currency header. Shopify requests send country/language context; Shopify determines market prices. Discovery shares eight best-selling products per market cache entry for ten minutes. `SearchDiscovery` displays at most eight on full pages and four in the drawer. Shopify discovery currently returns no popular words.

## Loading, empty, error, and retry states

- Loading: result pages show a product-grid skeleton; discovery shows four popular-term pill skeletons plus recommendation skeleton cards. The accessible live status distinguishes initial loading from “Loading more search results” while existing products remain visible.
- Empty: after a successful request with no products, the page shows an empty state and the shared discovery module.
- Initial error: a first-page failure shows “We couldn't load search results” with the stable description “Unable to load search results.” and a “Try again” action. Retry re-runs the active async-data request.
- Append error: if a later page fails, existing products remain visible with the stable message “Unable to load more results.” and an inline “Try again” action. If restoration fails before any product can be accumulated, the result area shows a retryable local error instead of a misleading empty state or discovery recommendations.
- Discovery error: an initial failure replaces terms/recommendations with “Unable to load recommendations.” and an inline Retry action. A background refresh failure keeps cached discovery visible and records the technical failure only in the console. Discovery failures do not route through the global error page. A successful discovery response with no terms or products renders no shell.
- Technical errors: framework, network, and backend exception text is logged with a search-specific console label for diagnostics and is never copied into user-visible state.
- Drawer focus: initial focus moves to the close button. The component records the opening active element and restores it on dismissal when it remains connected. Desktop activation uses click/Enter/Space, so restoring focus does not reopen the drawer. `USlideover` contains focus while open; the input does not automatically open the mobile keyboard.
- The global 404 error page’s “Browse products” action links to `/search`; search API failures remain local to the search result/discovery UI.

## Blog rendering boundary

`SearchResult.blogPosts` and the `useSearchResults().blogPosts` computed value remain typed and populated for backend compatibility, but Phase 1 does not render blog result cards in the search result page. Blog result presentation is explicitly deferred.

## Verification and quality gates

Focused coverage spans the search API, adapter, utilities, composables, components, and route pages. It covers synchronous API dependency capture, request contracts, response compatibility, 12+3 pagination and direct `?page=2` restoration, last-successful-page Load more state, later-page retention/retry, stable public errors with technical logging, ten-minute discovery expiry, currency switching, stale-content background refresh, malformed/case-duplicate term filtering, compact/full term limits, drawer placement/navigation cleanup, product-only scope copy, explicit result-grid layout, accessible append loading, discovery pill/product skeletons, independent partial-data sections, resolved-empty suppression, error replacement, and local loading/error transitions.

`scripts/search-browser-check.py` uses real Shopify data and injects an append outage in the browser. It checks retained products, same-cursor retry, unique links through the last page, fixed request size, hydration without first-page refetch, direct `?page=3` restoration, drawer focus, 4/8 recommendations, Japanese market rendering, and empty results. It fails on uncaught page errors. The injected HTTP failure is expected. Blog-result presentation remains outside this scope.

Shopify-specific unit coverage lives in `useSearchResults.shopify.test.ts`, `shopify-search.test.ts`, and the catalog service/server tests. It includes 615 products across 52 interactive pages, real totals, overlapping pages, first/append errors, retry, stale keyword/country/language responses, corrupt cursors, hydration, and back/forward reuse. The shared Vue test setup loads `copy.json` so drawer accessibility assertions use the real translated names.

Run the focused search tests while working on this flow:

```bash
pnpm test -- test/unit/adapters/search.adapter.test.ts test/unit/api/search.test.ts test/unit/utils/search.test.ts test/unit/composables/useSearchResults.test.ts test/unit/composables/useSearchDiscovery.test.ts test/unit/components/search/SearchResults.test.ts test/unit/components/search/SearchDiscovery.test.ts test/unit/components/search/SearchModal.test.ts test/unit/components/collection/CollectionGrid.test.ts test/unit/pages/search-landing.test.ts test/unit/pages/search-keyword.test.ts test/unit/pages/search-routes.test.ts
```

The normal quality gates are:

```bash
pnpm test
pnpm typecheck
pnpm build:dev
```

## Real-store fixtures and browser verification

Run against the store in `.env.development`, using an already authenticated Shopify CLI session with product read/write and publication read/write permissions. CLI authorization is separate from the Storefront token.

```bash
python scripts/shopify-search-fixtures.py seed --live
python scripts/search-browser-check.py --base http://localhost:3001 --keyword '*'
python scripts/shopify-search-fixtures.py cleanup --live
```

The seed creates 255 products with a unique `ozerosearchqa...` marker, tracked zero stock and deny-overselling policy, and publishes only to `Ozero Headless`. It records created IDs and handles in ignored `tmp/search-qa/manifest.json`. Always run cleanup after verification, including failed browser runs; cleanup verifies each remote ID/handle/tag before deleting only the recorded fixtures, and verifies the marker has no remaining products. An interrupted seed must be inspected/cleaned before starting another run. No tokens are stored in the manifest.

### Integration record — 2026-09-08

- Configured store: `gv1j1n-cf.myshopify.com`; Storefront API `2026-07`.
- Full unit suite: 124 files / 584 tests passed. `pnpm typecheck`, targeted ESLint and `pnpm build:dev` passed. The build reports existing dependency/deprecation/chunk-size warnings.
- Existing `glove` search: total 48; first page 12; all 48 unique products loaded. Injected HTTP append failure retained the first 12, and Retry reused the same cursor without fetching page 1 again.
- With 255 temporary zero-stock fixtures, wildcard `*` search returned 303 unique products across 26 pages (25 × 12 + 3), both in direct API traversal and the real browser. No repeated product links appeared; requests continued beyond 250 products.
- Browser checks passed for direct page-3 restoration, full-page eight / drawer four recommendations, English/Japanese results, empty searches, desktop Escape focus restoration and mobile close-button focus restoration.
- The built SSR application was also started separately and passed the same browser checks against the existing 48-product `glove` search, including hydration without first-page refetch.
- Cleanup completed: all 255 recorded fixtures were deleted after ID/handle/tag checks; the Admin API confirmed zero remaining products for marker `ozerosearchqafa5073418a93`. Existing store products were not deleted. Independent code review found no important issues.
- The shared test catalog now includes `copy.json`; existing focus assertions remain real DOM focus assertions. Two unrelated test harness mismatches found by the full suite were corrected: Tarbo MSW's missing `useNuxtApp` stub and the checkout-market test's non-ref market flag.

**Observed upstream limit:** Queries ranking the nearly identical fixture titles by the unique marker returned overlapping Shopify pages despite advancing cursors. This also reproduced with direct Storefront GraphQL requests outside the app (one traversal returned 183 unique IDs from 255 nodes). The exact upstream cause is unconfirmed; `unavailableProducts: SHOW` and price sorting with tied prices did not remove it. Wildcard search traversed all 303 unique products successfully. The application deduplicates overlapping pages and retains the true total, but cannot reconstruct products omitted by an upstream cursor chain. Do not interpret this test as a guarantee of snapshot-consistent Shopify relevance results during catalog/index changes. No search-ranking workaround or change to the default relevance ordering was introduced.
