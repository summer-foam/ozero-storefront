# Storefront search

Phase 1 provides submitted product search plus shared popular search terms and recommended products. The implementation keeps backend response quirks inside the API and adapter layers while pages consume stable search types. Typeahead, autocomplete, and per-keystroke suggestion requests are intentionally out of scope.

All Phase 1 search surfaces describe the currently supported product scope as “Find OZERO products.” Collection and blog-result copy stays deferred until those result types are actually rendered.

## Routes and submit-only behavior

- `/search` is the landing page. It renders the search form and discovery data, and calls `useSearchDiscovery` for popular terms and recommendations.
- `/search/{keyword}` is the result route. Both the landing form and the result-page form use `buildSearchPath`: blank input returns to `/search`; a non-blank term is trimmed, URI-encoded, and navigated to `/search/{keyword}`.
- Product search is submit-only. Typing does not call the product-search endpoint; a discovery-term click follows the same submit navigation path. The result page reads the route keyword and then loads results.
- The optional `page` query is normalized and drives pagination. “Load more” pushes the next page while preserving unrelated query parameters. Accumulated restoration is capped at 50 pages and stops earlier at the first successful response's reported `pageCount`, bounding SSR work from user-controlled deep links.

## Global search drawer

`components/search/SearchModal.vue` retains its historical component name but renders a right-side `USlideover` rather than a centered modal. Desktop content is capped at 560px; narrow viewports use the full available width. The drawer provides the overlay, Escape/outside-click dismissal, focus containment, and document scroll locking supplied by Nuxt UI.

The drawer is split into two regions:

- A fixed top search form contains the labelled product input, an icon submit action, and a 48px close target. Opening focus moves to the close button instead of the input, keeping keyboard focus inside the drawer without triggering an unwanted mobile keyboard or conflicting with the desktop header trigger.
- An independently scrolling discovery body renders up to six touch-sized popular-search chips followed by four recommended products in a two-column grid. Loading uses four pill skeletons for popular terms plus four product skeletons; a discovery failure replaces the content with a stable message and inline Retry action.

Submitting the form or selecting a popular term closes the drawer, clears its local keyword, and follows `buildSearchPath()` to the dedicated result route. Recommended cards continue to navigate directly to their product pages, while emitting a navigation event so the global drawer closes and clears its local keyword before the route is revealed.

`SearchResults.vue` keeps result retrieval on the dedicated page. It renders an explicit four-column desktop collection grid, separates the result count from the grid with a section header, distinguishes initial loading from append loading in its live announcement, and preserves existing products when an append retry is needed. Successful empty searches place shared discovery recommendations below the empty-state message instead of constraining them inside the centered empty-state action area.

## Backend request contracts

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

`useSearchResults` owns keyword result loading. It synchronously creates its search API before `useAsyncData`, then loads every page from 1 through the bounded route depth, maps each response, de-duplicates accumulated products, exposes counts/event ID and typed `blogPosts`, and controls `loadMore`/`retry`. Internal results carry their normalized keyword, currency identity, and last successfully loaded page: data from a previous keyword/currency is hidden during a new request, while page-only increments keep the already-rendered products and Load more state visible. The control is hidden only after the final requested page succeeds. A later-page failure keeps previously loaded products and becomes an append error; a first-page failure becomes an initial error. Opening `?page=2` directly therefore restores pages 1 and 2 (12 + 3 products in the mock `glove` fixture), while a failed second page keeps the first 12 and remains retryable.

## Response compatibility and blog contamination

The search adapter accepts both product collections used by backend variants: `models.productModels` and `models.models`. It combines them and removes duplicate products by ID (or slug fallback).

Blog data is read only from `blogModels.models`. Entries without a non-empty title are discarded and mapped to `BlogPostSummary`. Product-shaped fields that can appear under `blogModels` are not treated as blog posts; this prevents blog contamination of the product or blog result arrays.

## Mock mode and currency

When `config.public.useMock` is enabled, both API functions avoid the network. Discovery uses `services/mocks/search-discovery.fixture.json`, while submitted product searches use the dedicated `services/mocks/search-results.fixture.json`. The search fixture contains 15 products and supports the discovery terms `winter gloves`, `work gloves`, `touchscreen gloves`, and `ski gloves` through each product's name, key name, or labels. The local API applies the requested page and page size, so a broad `glove` search previews the normal 12-item first page and a 3-item second page. Mock product responses include an empty blog page and `eventId: "mock-search"`.

Both submitted-result and discovery fixture images reference files already available under `public/generated/`, keeping development preview independent from remote image hosts. The search API test verifies every discovery image URL resolves to a file under `public/`. Production configuration must set `NUXT_PUBLIC_USE_MOCK=false` and point `NUXT_PUBLIC_API_BASE` at the independently deployed OZERO backend; the production example includes the non-mock setting explicitly.

Live requests always include the normalized currency code in the `currency` header. Discovery caching and result request keys are currency-aware so changing currency does not reuse another currency’s data.

## Loading, empty, error, and retry states

- Loading: result pages show a product-grid skeleton; discovery shows four popular-term pill skeletons plus recommendation skeleton cards. The accessible live status distinguishes initial loading from “Loading more search results” while existing products remain visible.
- Empty: after a successful request with no products, the page shows an empty state and the shared discovery module.
- Initial error: a first-page failure shows “We couldn't load search results” with the stable description “Unable to load search results.” and a “Try again” action. Retry re-runs the active async-data request.
- Append error: if a later page fails, existing products remain visible with the stable message “Unable to load more results.” and an inline “Try again” action. If restoration fails before any product can be accumulated, the result area shows a retryable local error instead of a misleading empty state or discovery recommendations.
- Discovery error: an initial failure replaces terms/recommendations with “Unable to load recommendations.” and an inline Retry action. A background refresh failure keeps cached discovery visible and records the technical failure only in the console. Discovery failures do not route through the global error page. A successful discovery response with no terms or products renders no shell.
- Technical errors: framework, network, and backend exception text is logged with a search-specific console label for diagnostics and is never copied into user-visible state.
- Drawer focus: the search input is intentionally not autofocus-enabled. Initial focus moves to the close button, `USlideover` contains focus while open, and dismissal restores focus without forcing a mobile keyboard to appear.
- The global 404 error page’s “Browse products” action links to `/search`; search API failures remain local to the search result/discovery UI.

## Blog rendering boundary

`SearchResult.blogPosts` and the `useSearchResults().blogPosts` computed value remain typed and populated for backend compatibility, but Phase 1 does not render blog result cards in the search result page. Blog result presentation is explicitly deferred.

## Verification and quality gates

Focused coverage spans the search API, adapter, utilities, composables, components, and route pages. It covers synchronous API dependency capture, request contracts, response compatibility, 12+3 pagination and direct `?page=2` restoration, last-successful-page Load more state, later-page retention/retry, stable public errors with technical logging, ten-minute discovery expiry, currency switching, stale-content background refresh, malformed/case-duplicate term filtering, compact/full term limits, drawer placement/navigation cleanup, product-only scope copy, explicit result-grid layout, accessible append loading, discovery pill/product skeletons, independent partial-data sections, resolved-empty suppression, error replacement, and local loading/error transitions.

The local Playwright regression covers desktop header-drawer submission, the 12-to-15-item “Load more” flow with unique product links, direct empty-result navigation plus discovery recommendations, the `/search` landing page, and mobile drawer focus/submission. Each scenario also fails on browser console errors, page errors, failed requests, or local HTTP responses with status 400 or higher. Blog-result presentation remains outside this Phase 1 browser scope.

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
