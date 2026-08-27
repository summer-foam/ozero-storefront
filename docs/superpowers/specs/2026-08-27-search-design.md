# Storefront Search Design

**Date:** 2026-08-27  
**Status:** Approved in chat; awaiting written-spec review

## Goal

Deliver a stable Phase 1 storefront search that:

- searches and renders products only after the shopper submits a keyword;
- shows backend-provided popular terms and recommended products in both the global search modal and the `/search` landing page;
- preserves a typed extension point for blog results without rendering or depending on them yet;
- handles empty, malformed, and failed backend responses without escalating ordinary search failures to Nuxt's global error page.

Live typeahead, search filters, sorting, and rendered blog results are outside this phase.

## Backend Contracts

### Product search

Use `POST /api/Search/GetSearchDataSource` with:

```ts
{
  keyWord: string
  pageIndex: number
  pageSize: 12
}
```

The endpoint is public. Send the current storefront currency in the `currency` header. The response is normalized from the live shape:

- `models.productModels` is the preferred product collection;
- `models.models` is a compatibility fallback;
- `models.pageCount` and `models.totalCount` are the product pagination values;
- `blogModels` is preserved as a future blog source but is not required for product-search success;
- `eventId` is preserved when present.

The live backend has returned products under `blogModels.productModels`. Phase 1 must not interpret those values as blog posts.

### Search discovery

Use `GET /api/Search/GetSearchProductDataSourceList` with the current storefront currency in the `currency` header. Normalize:

- `words` into trimmed, non-empty, de-duplicated search terms;
- `products` into stable `ProductCard` objects.

The endpoint is public and can be requested anonymously.

## Frontend Architecture

Keep the repository's established data flow:

```text
pages/components
  -> search composables
  -> services/api/search.ts
  -> services/adapters/search.adapter.ts
  -> stable search and product types
```

Use two independent composables:

1. `useSearchDiscovery` owns popular terms, recommended products, discovery loading/error state, caching, and retry.
2. `useSearchResults` owns the route keyword, result pagination, accumulated product results, loading/error state, and retry.

Separating these flows prevents an optional discovery request from blocking submitted search results and avoids coupling global-modal state to result-page state.

Create one reusable discovery component for both the global modal and `/search`. It accepts a compact/wide presentation option while consuming the same stable data and emitting the same keyword-selection behavior.

Reuse the existing product presentation pipeline:

- map raw products with `mapProductCard`;
- render individual products with `ProductCard`;
- render result grids with `CollectionGrid` and existing skeleton components.

No page or component may read backend field names directly.

## Stable Types and Normalization

Replace the current `unknown[]` search result contract with explicit frontend models. The product result contains:

- `products: ProductCard[]`;
- `totalCount: number`;
- `pageCount: number`;
- `eventId?: string`;
- `blogPosts: BlogPostSummary[]` as a reserved extension point.

The discovery result contains:

- `words: string[]`;
- `products: ProductCard[]`.

The adapter must:

- accept missing or nullable response sections;
- prefer `models.productModels`, fall back to `models.models`, and tolerate both being present;
- de-duplicate products by non-empty `id`, then `slug` when no usable ID exists;
- normalize numeric pagination values to finite non-negative integers;
- map only blog-shaped entries from `blogModels.models` into the reserved blog list;
- ignore `blogModels.productModels` for blogs;
- distinguish a structurally invalid result response from a valid empty result so the page can show an error rather than a misleading zero-results state.

## Routing and Submission

Keep the existing routes:

- `/search` is the landing page;
- `/search/[keyword]` is the submitted result page;
- `?page=N` records the accumulated Load More depth.

Submission behavior remains centralized in `utils/search.ts`:

- trim leading and trailing whitespace;
- an empty submission navigates to `/search` and performs no product-search request;
- a non-empty submission navigates to the encoded keyword route;
- search requests occur only on form submission or popular-term selection, never on each keystroke.

On a keyword change, reset pagination to page 1 and discard results from the previous keyword. Invalid, non-integer, zero, or negative page values normalize to 1.

For a deep link such as `?page=3`, restore pages 1 through 3 so the rendered list matches the Load More URL. Initial page data is SSR-compatible. Load More updates the query and appends the next page without discarding already-rendered products.

## User Interface States

### Search modal and landing page

- Always keep the search form usable.
- Load discovery data when it is needed and reuse cached data for the same currency.
- Popular terms submit a search and close the modal when selected there.
- Recommended products link to the existing `/product/{slug}` route.
- A discovery failure affects only the discovery area and provides a retry action.

### Product result page

- Initial request: show product-grid skeletons.
- Success: show the normalized result count, product grid, and Load More when another page exists.
- Valid empty response: show an empty state and the shared discovery module.
- First-page failure or invalid response: show a local retryable error state while preserving the submitted keyword.
- Later-page failure: preserve existing products and show an inline retry action below the grid.

Use an accessible live region for result-count and request-status changes. Existing modal autofocus and keyboard form submission remain available.

## Error Boundary

Search empty states and recoverable API failures stay inside search pages/components. They must not call `showError` or render through `app/error.vue`.

The only search-related change to `app/error.vue` is to normalize its 404 action from `/search/` to `/search`. The global error page remains responsible only for page-level 404 and unrecoverable Nuxt errors.

## Caching and Currency

Read the current currency from the existing `ozero_currency` cookie via `useCurrency`; the current default is USD. Both search endpoints receive that code as the `currency` header.

Discovery data is cached per currency within the current Nuxt application session. A manual retry bypasses the cached error. Product results are keyed by keyword, normalized page, and currency so route or currency changes cannot reuse stale results.

## Verification

Add or expand automated coverage for:

- preferred and fallback product response collections;
- product de-duplication and `mapProductCard` normalization;
- pagination and event ID mapping;
- valid empty versus structurally invalid responses;
- ignoring product-shaped blog contamination while preserving valid future blog summaries;
- discovery word normalization and recommended-product mapping;
- exact endpoint methods, paths, body fields, and currency headers;
- empty keyword routing and encoded keyword routing;
- invalid page normalization, keyword reset, Load More accumulation, and retry behavior;
- initial loading, success, empty, first-page error, and later-page error UI states.

Run the repository quality gates:

```bash
pnpm test
pnpm build:dev
```

When the development API environment is available, also verify anonymous discovery and submitted product search against the documented Tarbo endpoint.

## Documentation Deliverables

After implementation:

- replace the placeholder-focused search documentation with a current search integration document under `docs/`;
- update `README.md` with the available search flow and its documentation link;
- document the backend response compatibility behavior and the intentionally deferred blog rendering.

