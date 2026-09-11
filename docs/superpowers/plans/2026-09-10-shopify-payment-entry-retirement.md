# Shopify Checkout and Legacy Payment Retirement Implementation Plan

**Authorization:** User approved this consolidated plan with `begin` on 2026-09-10.
**Goal:** Cart Checkout goes directly to freshly validated Shopify hosted checkout; retire local checkout and simulated transactions; authenticated order views query Shopify financial status.
**Architecture:** Nuxt 4/Pinia cart → server Storefront API → validated checkout URL → Shopify checkout/results. Account BFF → authenticated Customer Account API → ownership check → adapter → typed order UI.
**Workspace:** Existing `shopify-headless` branch contains uncommitted account migration work required by this change. Preserve it; no reset, unrelated staging, commit, deployment or live charge.

## Global constraints

- No browser query parameter, redirect, cart disappearance or local amount proves payment.
- No simulated transaction HTTP endpoints in any environment. Product mock flags confer no payment capability.
- No success fallback on Shopify errors, missing data or unknown financial status.
- No payment mutations or Admin permission bypass in customer status reads.
- Server validates session and order ownership; private/no-store responses; no credential or sensitive URL logging.
- Guests use Shopify hosted results/order emails; authenticated customers see their own orders on site.
- Preserve working account migration and non-transaction Tarbo consumers.
- Production card charging, store mutations and deployment are not part of local verification.

## Tasks and acceptance

- [x] 1. Retire POST /api/checkout/create, POST /api/payment/express and GET /api/payment/status with 410 LEGACY_PAYMENT_DISABLED, no-store, before reading input or invoking services. Remove runtime mock contracts; cover all mock flag combinations and alternate HTTP methods.
- [x] 2. Delete app/pages/checkout.vue and exclusively referenced step forms, useCheckout, payment wrappers/SDKs and obsolete tests. Remove CartSummary PayPal and cart Express bindings. Redirect /checkout and /ja/checkout (including trailing slashes/queries) to locale cart without carrying parameters.
- [x] 3. Cart checkout waits for writes, refreshes Shopify Cart, rejects missing/empty carts and validates a fresh absolute HTTPS checkout URL against configured exact store hosts. No credentials/unexpected ports, no cached URL fallback, duplicate clicks suppressed, errors visible, no automatic cart clear/purchase events. Pure mock cart cannot transact.
- [x] 4. Reuse authenticated Customer Account order queries. Normalize all financial statuses including unknown, fetch statusPageUrl and expose a typed validated link. Separate status-page and payment URLs. Preserve customer ownership checks, 401/404, no-store, account-switch response guards. Test authorized/paid/pending/partial/refund/expired/unknown and cross-customer reads.
- [x] 5. Replace /payment/success and /payment/failed with neutral Shopify result guidance in EN/JA; no old APIs or parameter-derived outcomes. Retire standalone legacy /orders/:number and fake continue-payment links; use authenticated Shopify payment links only.
- [x] 6. Disable /api/mock in production and require explicit dev opt-in. Block normalized Tarbo checkout/order/payment transaction paths (case/encoded variants) while testing unaffected consumers.
- [x] 7. Run relevant regression tests, pnpm test, pnpm typecheck, pnpm build:dev, pnpm i18n:check. Review combined diff and run local HTTP/browser checks where feasible. Record any pre-existing failures distinctly. Shopify test-payment/guest/account live acceptance remains explicitly unverified unless actually exercised.
- [x] 8. Add docs/shopify-checkout-payment.md and docs/shopify-checkout-payment-testing.md; update README and retire misleading checkout-shopify-bridge/checkout-payment-flow/payment-result-pages/payment-flow instructions.

## File responsibility and integration

| Unit | Files | Responsibility |
| --- | --- | --- |
| Retirement | server/api/{checkout,payment}, server/utils/checkout-payment-contracts.ts, new legacy guard | Permanent tombstones; no simulation execution |
| Legacy UI | app/pages/checkout.vue, components/checkout, composables/useCheckout.ts, services/api/{payment,checkout,order}.ts | Remove local checkout and fake resume; neutral results |
| Hosted checkout | composables/useCart.ts, services/shopify/checkout.ts, server/api/shopify/checkout.post.ts, config/shopify-runtime.ts, stores/cart.ts as needed | Fresh cart, server validated exact hosts, in-flight writes, safe navigation |
| Customer status | services/shopify/customer-orders.ts, services/adapters/customer-order.adapter.ts, types/customer-order.ts, account routes/components | Real status, official link, ownership and fail-closed errors |
| Bypass protection | server/api/mock/[...path].ts, server/api/tarbo/[...path].ts, server/utils/tarbo-proxy.ts | Dev-only mocks, normalized retired-path checks |
| Shared integration | nuxt.config.ts, package.json, pnpm-lock.yaml, locales, README, docs | Root coordinates shared edits |

## Test matrix

Legacy endpoints: 410 for true/false/missing/string flags, forged IDs and bodies; no body read/no upstream call. Checkout: no PayPal, no local page, fresh URL, empty/expired cart, network errors, tampered cached URL, invalid protocol/host/credentials/port, concurrent clicks and pending writes. Accounts: own/other/missing orders, all statuses, unknown values, API errors, session switch, trusted status/payment links. Compatibility: EN/JA old route redirects discard query; result-page forged success/failure parameters do not affect neutral output. Proxy: uppercase, nested encodings and traversal rejected without forwarding; normal catalog/content consumers retained.

## Release and rollback

Ship coordinated frontend/server changes; if staged, retire server endpoints first. Probe 410 endpoints and hosted Checkout after release, then own-order reads. Monitor safe error codes/counts only. On failure disable checkout or restore a safe hosted-checkout version; never restore mock-success handlers. Real test-store payment cases: success, cancellation, decline, authentication, pending/authorized, refunds, guest and logged-in flow, browser return. Do not claim these passed without execution evidence.

## Execution record

- Initial review: tasks share config/locales and retirement wrappers; root owns config/dependencies/docs, delegates disjoint UI and account changes. Shopify URL validator interface will be coordinated before consumers edit.
- Ruling: use current working branch rather than create a worktree from HEAD because required account work is uncommitted here and the user requested this branch. Preserve unrelated changes.
- Status: local implementation and verification complete. Full suite: 165 files / 859 tests passed; typecheck and development build passed; 13 HTTP checks and local EN/JA browser checks passed. Existing search translation interpolation check failure is documented separately. Live Shopify test-payment lifecycle remains a pre-release requirement; no deployment or real charge was performed. See docs/shopify-checkout-payment-testing.md for evidence and limitations.
