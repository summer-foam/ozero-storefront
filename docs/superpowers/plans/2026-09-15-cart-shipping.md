# Cart shipping implementation plan

> Implement task-by-task with superpowers:subagent-driven-development. User authorized implementation on 2026-09-15 (「把实现计划补充完善再实施」). Work in the existing clean `shopify-headless` checkout; do not push, deploy, or modify merchant shipping settings.

## Goal and specification

Ship fixed USD 10 per-order estimates, optional free-shipping progress, and the complete optional address-based Shopify quotation flow. Default to fixed; dynamic and carrier quotation remain disabled in production configuration. Shopify Checkout owns actual charges. The approved specification is the conversation and the concrete rules below.

## Architecture and constraints

- Nuxt 4 / Vue / TypeScript / Pinia; no additional UI or HTTP framework.
- `NUXT_PUBLIC_SHIPPING_MODE=fixed|dynamic`; `NUXT_PUBLIC_SHIPPING_FIXED_FEE_CENTS=1000`; `NUXT_PUBLIC_SHIPPING_INCLUDE_CARRIER_RATES=false`; `NUXT_PUBLIC_SHIPPING_FREE_POLICY=` (optional JSON policy). Runtime config is shared by server and browser. Invalid values fail closed to checkout calculation, never free.
- Fixed policy is a display copy, not automatically synchronized from Shopify. Dynamic quotes read Shopify rules. Environment changes require process restart/redeployment.
- USD only; unknown and zero are different. Use cents for all new calculations.
- Local estimates never replace Shopify cart totals or checkout/analytics evidence. Display merchandise after authoritative discounts plus estimated shipping, explicitly excluding tax. Unknown shipping displays merchandise amount only.
- Optional quotation failure must not itself disable checkout. Real cart synchronization/identity/currency failures retain existing protections.
- No-address dynamic state shows calculated at checkout. Address entry is optional and uses real street/city/postcode/state/country, with country matching current cart market. No fake address or IP-based location assumption.
- Address writes and quotation use existing per-cart server lock and frontend write queue. One-time address is reused/updated; persist no address or quote in localStorage. Checkout continues with Shopify address verification.
- Quotation response includes the refreshed normalized cart. Clear stale results on cart mutation, identity/invalidation, market, address edits, and policy changes. Ignore late results. Capture revisions before starting; a quote's own cart refresh must not invalidate its new result.
- Query all delivery groups (bounded pagination) and every applicable delivery option. Estimate the sum of the cheapest shipping choice in each group, labelled 'from' for alternatives. Reject incomplete/mixed-currency/nonfinite amounts; never use the first group alone. No selection write: customer selects delivery in Checkout.
- Carrier mode uses Shopify `withCarrierRates` and `@defer`, parses multipart responses completely, enforces time/size bounds, and rejects partial/error responses. Static rules work with regular JSON. Both implementations included now, carrier flag defaults off.
- Free-shipping policy defaults null. Supports explicit USD threshold, country scope, standard-shipping method and before/after item-discount basis for all products only. Unsupported eligibility hides progress. Reaching threshold is informational; does not override a Shopify quote. No automatic inference of a threshold from a zero quote.
- Components receive normalized typed props and emit events; composables call APIs; Shopify field mapping lives in adapters.

## Shared interfaces

`types/shipping.ts` defines ShippingAddress, ShippingPolicy, ShippingEstimate, ShippingGroup, ShippingOption, FreeShippingProgress, ShippingQuoteRequest, ShippingQuoteResponse. The API response contains `{ cart, estimate }`. Estimates carry status, source, amountCents, currency, isFrom, groups, quotedAt and optional reason. `readShippingPolicy(publicConfig)` parses the flattened runtime fields. `useCartShipping(store)` supplies policy, estimate, address, progress, estimating, estimateShipping(), invalidateEstimate(). Store supplies `requestShippingEstimate(address)` using the cart queue.

## Tasks and verification

- [x] 1. Policy, types and money utilities. Files: types/shipping.ts, config/shipping-policy.ts, utils/shipping.ts, nuxt.config.ts. Tests first: defaults 1000, invalid/negative values unknown, zero valid, disabled threshold hidden, country/currency mismatch, USD 60 less USD 8 plus USD 10 = USD 62, compare-at discounts not deducted twice.
- [x] 2. Shopify quote backend. Files: services/api/shipping.ts, services/shopify/shipping.ts, services/adapters/shopify-shipping.adapter.ts, server/api/shopify/shipping.post.ts, transport utility as needed. Reuse existing cart parser and per-cart lock, validate full cart secret, enforce server dynamic flag, USD and market evidence, sanitize errors. Tests first: two groups summed, missing rates, currency mismatch, address update not repeated add, mutation error, truncated page/response, carrier multipart, mode off, concurrency and timeout.
- [x] 3. Store and composable integration. Files: stores/cart.ts, composables/useCartShipping.ts, composables/useCart.ts. Keep grandTotal as authoritative legacy/checkout value; add distinct display total and checkout readiness. Quote writes queue with existing cart operations; catch optional failures without poisoning queue; real identity/cart failures still surface. Test stale requests, cart cleared or market changed, address edit, own response refresh, checkout waits for in-flight work.
- [x] 4. UI and locales. Files: components/cart/CartShippingEstimator.vue, CartSummary.vue, CartFreeShipBar.vue, app/pages/cart.vue, i18n/locales/{en,ja,ko}/commerce.json. Props/events only, optional collapsible real-address form, loading/error/no-options states, fixed/dynamic/unknown/free labels, merchandise-only label when shipping unknown. Remove hidden-progress skeleton. Test form submission/accessibility and separate checkout readiness.
- [x] 5. Integration review. Independently review backend and UI contracts, money and concurrency behavior; fix findings. Run targeted Vitest tests, full `pnpm test`, `pnpm build:dev`, locale consistency and changed-file lint where applicable. Live Shopify check uses a disposable guest cart and a clearly documented test address only if usable development credentials/network are available; never pay/place orders or change shipping rules. Record what is simulated versus verified live.
- [x] 6. Documentation. docs/cart-shipping.md describes env switch, settings ownership, formulas, states, limitations, test evidence and merchant activation checklist. Update docs/shopify-cart-discounts.md and README.md. Keep dynamic disabled in checked-in examples/defaults. User's private env files are not edited.

## Acceptance matrix

| Case | Expected |
| --- | --- |
| Default USD cart, no address | Fixed estimated USD 10; no estimator or progress |
| Change quantity | Still USD 10 per order |
| Dynamic without address | Unknown shipping; checkout allowed when cart is valid |
| Dynamic valid address | Normalized Shopify quote, complete delivery groups, refreshed cart |
| Quote fails or has no rates | No numeric fee, no USD 10 fallback, checkout remains available |
| Cart/address/market changed during request | Late quote discarded |
| Free policy missing | No bar, no skeleton, no free promise |
| Explicit threshold test USD 75, eligible USD 52 | Remaining USD 23; informational |
| Non-USD/unknown amounts | No USD substitution |
| Carrier deferred result incomplete | Unavailable, never partial estimate |
| Checkout | Existing Shopify verification and amount source preserved |

## Implementation record

Plan updated before implementation. All six tasks are complete. External Shopify rules remain merchant-owned; checked-in defaults and environment examples remain fixed, with dynamic/carrier quotes and free-shipping progress disabled.

Review fixes include explicit address-field clearing, HTTP 409 when a possibly mutated cart cannot be refreshed, and excluding pickup/local delivery from shipping estimates. Final verification: 240 test files / 1407 tests passed with `pnpm test --maxWorkers=4`; typecheck, development build, locale consistency and changed-file lint passed. Browser acceptance against built fixed/dynamic servers passed at 1440px and 390px, covering totals, address invalidation and optional failure recovery.

Live Shopify guest-cart verification returned USD 1.49 from, for both address creation and update; disposable cart lines were removed. This differs from the planned fixed USD 10 policy. Merchant fee alignment, the existing independent USD 100 free-shipping announcement fallback, and carrier activation limits are documented in `docs/cart-shipping.md`. No merchant settings, private environment files, orders or payments were changed. Documentation and README are updated.
