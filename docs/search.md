# Storefront search

Phase 1 provides submitted product search plus shared popular search terms and recommended products. The implementation keeps backend response quirks inside the API and adapter layers while pages consume stable search types.

## Routes and submit-only behavior

- `/search` is the landing page. It renders the search form and discovery data, and calls `useSearchDiscovery` for popular terms and recommendations.
- `/search/{keyword}` is the result route. Both the landing form and the result-page form use `buildSearchPath`: blank input returns to `/search`; a non-blank term is trimmed, URI-encoded, and navigated to `/search/{keyword}`.
- Product search is submit-only. Typing does not call the product-search endpoint; a discovery-term click follows the same submit navigation path. The result page reads the route keyword and then loads results.
- The optional `page` query is normalized and drives pagination. “Load more” pushes the next page while preserving unrelated query parameters. Accumulated restoration is capped at 50 pages and stops earlier at the first successful response's reported `pageCount`, bounding SSR work from user-controlled deep links.

## Global search drawer

`components/search/SearchModal.vue` retains its historical component name but renders a right-side `USlideover` rather than a centered modal. Desktop content is capped at 560px; narrow viewports use the full available width. The drawer provides the overlay, Escape/outside-click dismissal, focus containment, and document scroll locking supplied by Nuxt UI.

The drawer is split into two regions:

- A fixed top search form contains the labelled product input, an icon submit action, and a 48px close target. Opening focus moves to the close button instead of the input, keeping keyboard focus inside the drawer without triggering an unwanted mobile keyboard or conflicting with the desktop header trigger.
- An independently scrolling discovery body renders touch-sized popular-search chips followed by four recommended products in a two-column grid. Loading uses four product skeletons and discovery failures retain an inline retry action.

Submitting the form or selecting a popular term closes the drawer, clears its local keyword, and follows `buildSearchPath()` to the dedicated result route. Recommended cards continue to navigate directly to their product pages, while emitting a navigation event so the global drawer closes and clears its local keyword before the route is revealed.

`SearchResults.vue` keeps result retrieval on the dedicated page. It renders an explicit four-column desktop collection grid, separates the result count from the grid with a section header, distinguishes initial loading from append loading in its live announcement, and preserves existing products when an append retry is needed. Successful empty searches place shared discovery recommendations below the empty-state message instead of constraining them inside the centered empty-state action area.

## Backend request contracts

Product results use `POST /api/Search/GetSearchDataSource` through `searchProducts`:

```ts
{
  keyWord: string
  pageIndex: number // 1-indexed
  pageSize: number // Phase 1: 12
}
```

The selected currency is sent as the `currency` request header. Discovery data uses `GET /api/Search/GetSearchProductDataSourceList`, also with the `currency` header. The API wrapper preserves these endpoint names and request fields exactly.

## Composable responsibilities

`useSearchDiscovery` owns shared discovery data. It loads popular `words` and recommended products, caches them per normalized currency, exposes pending/error state, and supports an explicit refresh. Concurrent same-currency loads share one in-flight promise stored on the current Nuxt app instance, keeping SSR requests isolated while avoiding duplicate client-session requests.

`useSearchResults` owns keyword result loading. It loads every page from 1 through the bounded route depth, maps each response, de-duplicates accumulated products, exposes counts/event ID and typed `blogPosts`, and controls `loadMore`/`retry`. Internal results carry their normalized keyword and currency identity: data from a previous keyword/currency is hidden during a new request, while page-only increments keep the already-rendered products visible. A later-page failure keeps previously loaded products and becomes an append error; a first-page failure becomes an initial error.

## Response compatibility and blog contamination

The search adapter accepts both product collections used by backend variants: `models.productModels` and `models.models`. It combines them and removes duplicate products by ID (or slug fallback).

Blog data is read only from `blogModels.models`. Entries without a non-empty title are discarded and mapped to `BlogPostSummary`. Product-shaped fields that can appear under `blogModels` are not treated as blog posts; this prevents blog contamination of the product or blog result arrays.

## Mock mode and currency

When `config.public.useMock` is enabled, both API functions avoid the network. Discovery uses `services/mocks/search-discovery.fixture.json`; product search filters that fixture locally by product name, key name, or labels and applies the requested page and page size. Mock product responses include an empty blog page and `eventId: "mock-search"`.

Live requests always include the normalized currency code in the `currency` header. Discovery caching and result request keys are currency-aware so changing currency does not reuse another currency’s data.

## Loading, empty, error, and retry states

- Loading: result pages show a product-grid skeleton; discovery shows recommendation skeleton cards. The accessible live status distinguishes initial loading from “Loading more search results” while existing products remain visible.
- Empty: after a successful request with no products, the page shows an empty state and the shared discovery module.
- Initial error: a first-page failure shows “We couldn't load search results” with a “Try again” action. Retry re-runs the active async-data request.
- Append error: if a later page fails, existing products remain visible and an inline alert offers “Try again”. If restoration fails before any product can be accumulated, the result area shows a retryable local error instead of a misleading empty state or discovery recommendations.
- Discovery error: the discovery section keeps its shell and shows an inline error with a retry action. Discovery failures do not route through the global error page.
- Drawer focus: the search input is intentionally not autofocus-enabled. Initial focus moves to the close button, `USlideover` contains focus while open, and dismissal restores focus without forcing a mobile keyboard to appear.
- The global 404 error page’s “Browse products” action links to `/search`; search API failures remain local to the search result/discovery UI.

## Blog rendering boundary

`SearchResult.blogPosts` and the `useSearchResults().blogPosts` computed value remain typed and populated for backend compatibility, but Phase 1 does not render blog result cards in the search result page. Blog result presentation is explicitly deferred.

## Verification and quality gates

Focused coverage spans the search API, adapter, utilities, composables, components, and route pages. It covers request contracts, response compatibility, bounded pagination, stale-data suppression, duplicate handling, drawer placement/navigation cleanup, explicit result-grid layout, accessible append loading, and local loading/error transitions.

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
