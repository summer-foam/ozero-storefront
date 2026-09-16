# OZERO PDP high-fidelity implementation plan

## Approved specification

Recreate the observed Vuori Knox PDP composition and responsive interactions inside the existing Nuxt `/product/[slug]` route. Use OZERO identity and actual Shopify commerce data. Optional demonstration photography must be free to use, attributed, isolated from Shopify catalog writes, and clearly identified as a preview. Keep the existing size-guide components and cart drawer behavior. Do not implement Find My Size or AI chat. Preserve wishlist, restock, market, SEO, analytics, and checkout behavior.

## Global constraints

- Nuxt 4, Nuxt UI, NuxtImg, Pinia, existing service/adapter/type boundaries.
- Desktop 1440×1000: 2/3 double-column 4:5 media, 4px gap; purchase column ~381px with 48px padding. Mobile 390×844: summary, full-width swipe gallery, 16px content padding, inline and conditional sticky purchase action.
- Product title 21px desktop/20px mobile, regular weight; body 14px; #333 action, 44px buttons, 36px swatches, 2px corners. Keep project MiSans font.
- No fake prices, availability, reviews, fit data, payment terms, or free-shipping policy.
- No Shopify admin writes, deployment, commits, or changes to unrelated untracked files.
- User authorized implementation with `begin`; later corrections override the initial proposed plan.

## Tasks

- [x] 1. Media: responsive grid/carousel, inline desktop zoom, white mobile lightbox, stable loading, accessible controls.
- [x] 2. Product state: variant-image mapping, URL synchronization, legal color/size changes, shared purchase controller. Add focused regression tests before state changes.
- [x] 3. Purchase composition: summary/rating links, existing size guide, inline action, conditional sticky desktop/mobile action, detail accordions, existing wishlist/restock and cart drawer.
- [x] 4. Recommendations: horizontal rail, real product variants loaded through composable, color/size quick add, local errors, market isolation.
- [x] 5. Reviews: responsive summary, search/sort/rating filtering, mobile filter drawer, honest full-result query semantics, paging and failures, no unsupported body/height/size filters.
- [x] 6. Free-photo preview: opt-in, source/license record, no live catalog mutation or product-photo substitution in normal commerce mode.
- [x] 7. Verification: focused tests, full tests with bounded workers, build:dev, lint/type/i18n checks, Playwright desktop/mobile/reference screenshots, exception cases.
- [x] 8. Documentation: docs/pdp-vuori-replica.md and README link, final limitations and test evidence.

## Review task brief (Task 5)

Own `components/product/ProductReviews.vue`, review-specific new components, `composables/useProductReviews.ts`, `services/api/judge-me.ts`, `services/judge-me/reviews.ts`, `server/api/judge-me/reviews.get.ts`, review types/utilities/tests if required. Do not edit PDP page, product types, cart, or shared translation JSON; new localizable labels may be exported separately for parent integration.

Current provider reads paged published reviews and counts; component filters only loaded items. Implement search and sorting/rating with accurate scope: prefer verified upstream capabilities, or explicit complete published-review retrieval/caching with bounded work and failure handling, never label a filtered partial page as all results. Keep existing public props/events compatible for the page. Add optional query props/events if needed and tell parent wiring. Preserve loading, append error/retry, media and verified-buyer indicators. Desktop summary across top and row reviews; mobile Filters dialog opening from left, separate Sort. Fit only with real supplied evidence. No AI summary card, fake review content, or nonexistent height/body facets. Test query/paging and stale product response protection. Use CodeGraph before code discovery, apply_patch for edits, no subagents or commits. Provide test results and concise integration contract.

## Execution log

- Initial tree: clean tracked files; five unrelated untracked docs/scripts preserved.
- User overrides: free licensed demo photography; no Find My Size/AI; existing size guide; retain cart drawer.
- Working in the user-selected checkout on `shopify-headless`; no branch or worktree mutation needed for this scoped task.
- Implemented and independently reviewed. Full regression: 248 files / 1475 tests; typecheck, i18n check, scoped ESLint (0 errors / 6 warnings), build:dev passed. Playwright CLI verified desktop/mobile native gallery, original size guide/cart drawer, variant URL, recommendation SKU add/remove, and photo sources.
- Default review sorting intentionally labels provider order as “Default order”; no undocumented chronological guarantee. Advanced complete queries are bounded; errors provide reset.
- Documentation: docs/pdp-vuori-replica.md and README updated. No commits or deployment.
