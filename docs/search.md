# Storefront search

Phase 1 provides submitted product search plus shared popular search terms and recommended products. The implementation keeps backend response quirks inside the API and adapter layers while pages consume stable search types.

## Routes and submit-only behavior

- `/search` is the landing page. It renders the search form and discovery data, and calls `useSearchDiscovery` for popular terms and recommendations.
- `/search/{keyword}` is the result route. Both the landing form and the result-page form use `buildSearchPath`: blank input returns to `/search`; a non-blank term is trimmed, URI-encoded, and navigated to `/search/{keyword}`.
- Product search is submit-only. Typing does not call the product-search endpoint; a discovery-term click follows the same submit navigation path. The result page reads the route keyword and then loads results.
- The optional `page` query is normalized and drives pagination. “Load more” pushes the next page while preserving unrelated query parameters.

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

`useSearchDiscovery` owns shared discovery data. It loads popular `words` and recommended products, caches them per normalized currency, exposes pending/error state, and supports an explicit refresh.

`useSearchResults` owns keyword result loading. It loads every page from 1 through the route’s requested page, maps each response, de-duplicates accumulated products, exposes counts/event ID and typed `blogPosts`, and controls `loadMore`/`retry`. A later-page failure keeps previously loaded products and becomes an append error; a first-page failure becomes an initial error.

## Response compatibility and blog contamination

The search adapter accepts both product collections used by backend variants: `models.productModels` and `models.models`. It combines them and removes duplicate products by ID (or slug fallback).

Blog data is read only from `blogModels.models`. Entries without a non-empty title are discarded and mapped to `BlogPostSummary`. Product-shaped fields that can appear under `blogModels` are not treated as blog posts; this prevents blog contamination of the product or blog result arrays.

## Mock mode and currency

When `config.public.useMock` is enabled, both API functions avoid the network. Discovery uses `services/mocks/search-discovery.fixture.json`; product search filters that fixture locally by product name, key name, or labels and applies the requested page and page size. Mock product responses include an empty blog page and `eventId: "mock-search"`.

Live requests always include the normalized currency code in the `currency` header. Discovery caching and result request keys are currency-aware so changing currency does not reuse another currency’s data.

## Loading, empty, error, and retry states

- Loading: result pages show a product-grid skeleton; discovery shows recommendation skeleton cards. An accessible live status announces loading.
- Empty: after a successful request with no products, the page shows an empty state and the shared discovery module.
- Initial error: a first-page failure shows “We couldn't load search results” with a “Try again” action. Retry re-runs the active async-data request.
- Append error: if a later page fails, existing products remain visible and an inline alert offers “Try again”.
- Discovery error: the discovery section keeps its shell and shows an inline error with a retry action. Discovery failures do not route through the global error page.
- The global 404 error page’s “Browse products” action links to `/search`; search API failures remain local to the search result/discovery UI.

## Blog rendering boundary

`SearchResult.blogPosts` and the `useSearchResults().blogPosts` computed value remain typed and populated for backend compatibility, but Phase 1 does not render blog result cards in the search result page. Blog result presentation is explicitly deferred.

## Verification and quality gates

Focused route coverage is in `test/unit/pages/search-routes.test.ts`. Related API, adapter, composable, and search-component tests cover request contracts, response compatibility, pagination, duplicate handling, and state transitions.

Run the focused route test while working on route wiring:

```bash
pnpm test -- test/unit/pages/search-routes.test.ts
```

The normal quality gates are:

```bash
pnpm test
pnpm build:dev
```
