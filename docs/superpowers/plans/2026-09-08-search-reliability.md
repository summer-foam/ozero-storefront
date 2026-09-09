# Shopify search reliability implementation plan

**Goal:** Cursor-based product search with accurate totals, recoverable append failures, isolated market/keyword state and verified drawer accessibility.

**Architecture:** Keep the existing mock adapter path. Select a dedicated Shopify composable before constructing legacy API dependencies; retain successful cursor pages in page-local state and serialize them through Nuxt async data. Continue using stable product models and server-side Storefront credentials.

**Accepted scope:** P1 pagination/count/retry/tests, P2 drawer translation/focus tests, eight full-page recommendations and four drawer recommendations. Popular terms and predictive search remain deferred. The user approved implementation with `begin` and authorized temporary test products in the env-configured store.

- [x] Capture regression failures for totals, cursor paging, append retry and state isolation.
- [x] Read `search.totalCount` and preserve it through the catalog/API contract.
- [x] Implement fixed 12-item pages, successful-page retention, deduplication and `hasNextPage` termination.
- [x] Retain `?page=N` restoration (50-page initial bound); permit interactive loading beyond 50 pages.
- [x] Reset on keyword/country/language/currency changes and reject stale responses.
- [x] Preserve cursor state across hydration and back/forward navigation.
- [x] Separate initial/append errors; Retry starts at the failed cursor.
- [x] Show translated total/loaded counts and loading announcements.
- [x] Share eight recommendations; retain four-item drawer limit.
- [x] Load the real copy catalog in component tests and restore drawer trigger focus on dismissal.
- [x] Run the complete unit suite, typecheck, targeted lint and development build.
- [x] Verify real Storefront pagination above 250 products, injected append failure, cursor retry and 4/8 recommendations.
- [x] Finish independent review and verify fixture cleanup; record final results in `docs/search.md`.

## Validation details

The Shopify composable suite includes 615 products across 52 interactive pages, 50-page restoration bounds, overlapping pages, invalid cursor recovery, keyword/country/language switching, deep-link failures, request coalescing and hydration. The legacy tests remain separate. Two pre-existing full-suite test harness failures were fixed without production changes: missing `useNuxtApp` mock in Tarbo MSW contracts and a plain object standing in for a Vue ref in the checkout market test.

Live fixtures use a unique marker, tracked zero stock and deny-overselling policy. Only the Headless publication is enabled. Cleanup verifies recorded remote IDs, handles and tags before deletion. Upstream ranked-search overlap was observed independently of the app; wildcard search provides the repeatable full-catalog pagination boundary check. This limitation must remain visible in the final integration record.
