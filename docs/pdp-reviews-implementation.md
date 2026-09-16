# PDP reviews implementation

The PDP reviews slice sends search, rating, and sort criteria to the server. Default queries retain normal published-review pagination. Advanced queries retrieve pages of 100 up to 1,000 published reviews, then filter/sort the complete set. Advanced queries exceeding the bound or returning an incomplete set fail with a sanitized error and offer Clear filters to recover default paging; they are never presented as complete partial results. The internal `newest` token preserves the legacy provider default; the UI says “Default order” because the documented endpoint exposes no sorting guarantee.

## Files and contracts

- `ProductReviews.vue`: preserves existing props and `retry` / `load-more` events; adds optional `query: ProductReviewQuery` and `query-change` with a partial `ProductReviewQuery`. Search submits explicitly, desktop rating/sort emit immediately, and mobile filter drafts commit once through a left-side Nuxt UI `USlideover` (which supplies dialog focus, Escape, focus restoration, and scroll locking). Search inputs have associated labels. Rows retain verified-buyer and media rendering. Stars use `#333`; generated review summaries/themes are not rendered. A fit panel appears only when real `highlights.fit` evidence is supplied.
- `useProductReviews.ts`: exposes readonly `query` and `setQuery(partial)`. A query resets to page zero. Sequence guards prevent a late response for a previous product or query from replacing current state.
- `services/api/judge-me.ts`, `server/api/judge-me/reviews.get.ts`, and `services/judge-me/reviews.ts`: accept `search`, `rating`, and `sort` and implement bounded complete-result semantics for search, rating, and non-default sorting. Baseline/newest uses Judge.me's paged published-reviews endpoint without the 1,000-result full-retrieval bound. Global rating/distribution counts remain separate from filtered query totals. Supported sorts are `newest`, `highest`, and `lowest`; unsupported helpful/body/height/size facets are intentionally absent.
- `types/review.ts`: exports `ProductReviewQuery` and `ProductReviewSort`.

Page wiring should pass `:query="productReviews.query.value"` (or the template-unwrapped equivalent) and handle `@query-change="productReviews.setQuery"`.

All review labels are integrated under `commerce.pdp` in the English, Japanese, and Korean catalogs. Search fields expose accessible names through `aria-label`/`aria-labelledby`; the mobile rating select is also explicitly named.

## Verification

Focused coverage exercises full-set filtering/sorting/paging, the 1,000-review safety bound, stale-product response protection, query forwarding, unchanged retry/load-more behavior, and the mobile left filter drawer. Run:

```bash
pnpm exec vitest run test/unit/components/product/ProductReviews.test.ts test/unit/composables/useProductReviews.test.ts test/unit/services/judge-me/reviews.test.ts test/unit/server/judge-me-reviews.test.ts --maxWorkers=1
```
