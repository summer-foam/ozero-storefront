# Shopify cart discounts implementation plan

Goal: Apply/remove Storefront discount codes and keep cart amounts, restoration and checkout consistent.

Architecture: Reuse /api/shopify/cart and updateShopifyCartDiscounts. Normalize Shopify fields in the adapter; Pinia owns authoritative state and serializes mutations; components consume stable types. Stack: Nuxt 4, Vue, Pinia, Storefront 2026-07, Vitest.

Spec: User-approved conversation plan (2026-09-10); implementation authorized with `begin`.

## Constraints and decisions

- Preserve the existing uncommitted Shopify migration on branch shopify-headless; work in this authorized checkout, not a clean checkout missing that work.
- One input, preserve existing codes, remove by code. Shopify decides applicability and combinations.
- Compare-at savings are informational, never deducted again. Use Shopify line costs, application allocations and authoritative cart total.
- Unknown shipping is calculated at checkout. No invented free shipping or locally recomputed Shopify discount percentages.
- Read/write sync joins one per-store queue. Checkout waits; failures require reconciliation. Never persist discount truth independently of Shopify.
- No commits, remote discount creation, deployment or payment submission are part of this task.

## Tasks

- [x] 1. Add regression tests and stable CartDiscountCode/CartDiscount models and line cost fields.
- [x] 2. Extend shared GraphQL cart fields, map applicability, actual application allocations, line money and missing-vs-zero totals; validate GraphQL.
- [x] 3. Queue discount changes, restoration and market writes in stores/cart.ts; capture identities, reject stale responses, track pending/failed synchronization and clear obsolete money.
- [x] 4. Wire useCart apply/remove/retry and derived remote codes; recalculate mock coupons after item changes, avoid repeat success toasts on restoration.
- [x] 5. Update coupon form, line amounts, summary, page and English/Japanese strings; show unknown shipping and updating/error states.
- [x] 6. Run targeted and full unit tests, typecheck, i18n check, changed-file lint and build:dev. Verify an isolated real cart with existing code if configuration permits; document missing scenarios honestly.
- [x] 7. Write docs/shopify-cart-discounts.md and docs/shopify-cart-discounts-testing.md; update README and complete this ledger.

## Test cases

- $50 compare-at / $40 sale => $40 before shipping; a $4 coupon => $36, never $26.
- Automatic + code allocations counted once; shipping discounts separated; USD/JPY; zero is valid, absent money stays unknown.
- Codes restored, inapplicable codes retained, quantity changes update applicability, no success toast during restoration.
- Apply/remove preserve unrelated codes; case-insensitive duplicate; empty input; request failure/ambiguous response.
- Queue quantity/apply/checkout and restore/apply; late response after clear or ID change cannot repopulate cart.
- Error visible alongside applied codes; disable duplicate submits; unknown shipping and total display honestly.

## Validation record

Final unit suite: 173 files / 935 cases passed. Typecheck, changed-file ESLint and diff checks passed. Existing search interpolation mismatch prevents the global i18n check from passing; new discount strings match. US and JP Storefront smoke passed and carts were cleaned up. Real browser apply/invalid/remove/restore passed; Hosted Checkout rejected WELCOME15 even through its native input, so final checkout discount eligibility remains unverified pending merchant-rule investigation. No order/payment submissions. See docs/shopify-cart-discounts-testing.md for evidence and limits.

Final development-environment build completed successfully with exit code 0.
