# Country selection and market recovery implementation plan

Goal: keep OZERO styling, introduce a confirmable US/JP/KR location dialog, enable the three existing markets for browsing and checkout, and repair cart recovery and the reported TLS request.

Approved: user said `begin` after reviewing the detailed plan in this conversation.

Architecture: reuse the existing Nuxt UI, market context resolver, localized paths and Shopify cart reconciliation. Draft country selection is local to the dialog. Cart invalidation is distinct from a confirmed request failure. Prices remain authoritative Shopify USD amounts.

## Execution checklist

- [x] Verify current Shopify US/EN, JP/JA, KR/KO context and investigate failed request initiator.
- [x] Reproduce focus/cross-tab cart false failures in regression tests, then implement recovery with stale response protection.
- [x] Implement country selection dialog and explicit switch outcomes with behavioral tests.
- [x] Enable public selection and checkout for the three existing countries; verify server gates and currency checks.
- [x] Fix the TLS request at its verified source, preserving trusted checkout URL and privacy boundaries.
- [x] Run focused tests, i18n check, full unit suite, typecheck and build:dev.
- [x] Verify desktop/mobile dialog and cart/checkout transitions with Playwright CLI; record actual external limits.
- [x] Document behavior, diagnosis, configuration and validation; update README without overwriting existing changes.

## Decisions and evidence

- Work in the user-approved existing checkout, preserving its uncommitted deployment/documentation changes. No commit, push or production deployment is implied.
- Countries are US, JP and KR. GB, MX and CA are disabled placeholders and are outside the approved scope.
- On 2026-09-15 TLS probes succeeded for ozero.cc and ozero-store.myshopify.com, but checkout.ozero-store.myshopify.com failed its TLS handshake. CDP subsequently traced the request to Shopify storefront-banner.js on the homepage, before Checkout Kit was opened. The production privacy hostname requires an environment change and redeployment; this has not been performed.
- The existing window focus handler assigns syncError before any failed request. The global region notice translates every syncError into a region failure; regression coverage must distinguish invalidation and actual failure.
- Existing JP/KR search indexing remains a separate release control from browse/checkout availability; keep indexable=false while enabling public selection and checkout.

## Outcome

Implemented and locally verified. Full suite: 244 files / 1,441 tests; i18n, typecheck and build passed. Playwright CLI covered desktop/mobile confirmation, cancellation/focus, real-cart outage retry, product URL preservation and checkout window close recovery. All three Shopify guest checkout preparations and synthetic postal-zone quotes passed; test cart lines were removed. See [full record](../../country-switcher.md). Production environment correction and deployment remain outstanding and are explicitly documented.

## Follow-up: quiet background cart updates

User requested no homepage refresh banner. Removed the global notice mount; status and retry are now local to the cart page and opened cart drawer. Existing automatic synchronization and checkout verification are preserved. The cart page uses its existing refresh handler, which also clears old checkout/coupon errors. Documentation and README reflect the new placement.
