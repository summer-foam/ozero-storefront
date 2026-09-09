# PDP cart reliability implementation plan

**Goal:** Prevent concurrent cart creation, surface pending/failure/retry feedback, and stop treating unknown stock as ten units.

**Architecture:** A per-Pinia-store queue serializes remote additions and coalesces identical pending submissions. The purchase composable awaits an explicit success/failure result and owns page-local feedback. Both responsive purchase controls share that controller.

**Tech stack:** Nuxt 4, Vue, Pinia, existing Shopify cart service, Vitest.

**Spec:** User-approved five-step plan in the conversation (2026-09-08).

## Constraints

- Preserve existing user changes, mock cart behavior, required option checks and sold-out behavior.
- No new dependencies or automatic mutation retries; no checkout navigation on add.
- Unknown stock stays absent from CartItem.maxQuantity; the UI uses the existing route's 250-unit submission limit.
- Concurrency scope is one Pinia instance, not multiple tabs or server-wide idempotency.

## Tasks

- [x] Add deferred-response regressions in `test/unit/stores/cart.test.ts`: one create for duplicate calls, queued adds reuse the returned ID, failures release the queue, null responses fail, response data and persistence are preserved.
- [x] Update `stores/cart.ts`: return `Promise<CartAddResult>`; key pending adds by variant, quantity and market; serialize work after restore; snapshot inputs; keep failures observable without unhandled rejections.
- [x] Add purchase regressions in `test/unit/composables/useProductPurchase.test.ts`: pending state, repeat clicks, failure/retry, unknown stock and known limits.
- [x] Update `composables/useProductPurchase.ts`: synchronously guard submissions, await store result, clear pending in finally, expose localized error keys; distinguish stock from UI ceiling.
- [x] Update `components/product/ProductPurchasePanel.vue` and `app/pages/product/[slug].vue`: loading/busy state and persistent error adjacent to desktop/mobile actions. Add English/Japanese/Korean strings. Both now render `ProductPurchaseAction.vue`.
- [x] Verify rendered purchase controls with component tests; preserve existing tests.
- [x] Run focused tests, `pnpm test`, `pnpm build:dev`, and localization validation. Record results in `docs/pdp-cart-reliability.md`, linked from README. Full-suite and localization failures in untouched areas are recorded; build and scoped lint passed.

Each regression is run before its corresponding implementation, then rerun after the fix.
