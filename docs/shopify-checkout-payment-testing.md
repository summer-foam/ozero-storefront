# Checkout/payment retirement verification

## Automated checks

Run `pnpm test`, `pnpm typecheck`, `pnpm build:dev`, and `pnpm i18n:check`.

Important regression suites:

- `test/unit/server/legacy-payment-routes.test.ts`: true/false/missing/string mock flags, 410 and no transaction body read.
- `test/unit/server/tarbo-proxy.test.ts`: transaction path casing/encoding, unsafe path rejection and retained non-payment consumers.
- `test/unit/config/legacy-commerce.test.ts`: safe locale redirects and production mock exclusion.
- `test/unit/services/shopify/checkout-security.test.ts`: exact trusted hosts, scheme, credentials, port and malformed URL rejection.
- `test/unit/server/shopify-checkout.test.ts`: current buyer identity, guest identity clearing, fresh Shopify data, empty/unknown/mismatched cart and upstream failure.
- `test/unit/server/shopify-checkout-route.test.ts`: server session binding, expired/revoked session, Origin, trusted buyer IP, and serialized cross-account checkout requests.
- `test/unit/api/shopify-checkout-session.test.ts`: session observation before checkout and revalidation before navigation.
- `test/unit/stores/cart.test.ts`: serialized writes, checkout mutation lock and failed writes.
- `test/unit/composables/useCart.checkout.test.ts`: fresh URL, cached URL ignored, duplicate clicks, preview mode, query failure and market change.
- `test/unit/adapters/customer-order.adapter.test.ts` and `test/unit/services/customer-orders.test.ts`: financial states, validated links, requested ID and customer ownership across pagination.
- `test/unit/server/account-order-session-binding.test.ts` and customer-session/client suites: account-switch header binding, rejection before order reads, and stale private data cleared on 409.
- Cart/result/account component tests: single checkout action, neutral old results and distinct official status/payment links.

GraphQL list/detail/parcel queries were validated against Shopify's Customer Account schema during implementation. That verifies query shape, not the target shop's live permissions or payment lifecycle.

## Local HTTP acceptance

- Request retired routes with GET/POST/PUT/HEAD and forged success/mock parameters: 410, no-store, no generated payment data.
- Request `/checkout?step=payment` and `/ja/checkout/`: 302 to clean locale cart.
- Request standalone guest order URLs with email parameters: 302 to the same guest route without private query fields, then show the email-required lookup form. See [guest lookup verification](guest-order-lookup.md).
- Request production `/api/mock/order/GetOrderDetailDataSource`: 404 even if product mock mode is set true.
- Request retired Tarbo payment endpoints: 410; encoded malformed paths may return 400. No upstream payment request.
- Open old success/failure pages in EN/JA: neutral result guidance and no payment API request.

## Shopify test-store acceptance — requires actual execution

- Verify returned checkout/account hosts and configure exact additional hosts if required.
- Guest checkout succeeds using a Shopify test payment and stays on Shopify results.
- Signed-in customer completes checkout and sees the same financial status in the account center.
- Cancelled, declined and authentication-required checkout does not yield an OZERO success page.
- Authorized/pending/partially-paid orders are not described as fully paid.
- Refund/partial-refund status matches Shopify.
- A second customer cannot access the first customer's order; expired session prompts sign-in.
- Slow Shopify response, back navigation, duplicate clicks and stale carts do not create local orders or mark payment as successful.

Do not exercise this checklist using a real charge merely to validate frontend code. Record test order identifiers privately and only after testing is authorized in the test store.

## Execution record

- Initial related baseline: 24 tests passed before implementation.
- Regression red phase reproduced fixed mock responses and acceptance of untrusted checkout hosts.
- Final full suite: `pnpm test --maxWorkers=4` passed, 165 files / 859 tests. Worker count was bounded after an initial highly concurrent run hit an address-form timeout; the focused rerun and final full suite passed.
- `pnpm typecheck` and `pnpm build:dev` passed. `git diff --check` passed.
- `pnpm i18n:check` remains blocked by the pre-existing `commerce.search.resultCount` interpolation-count mismatch (English plural variants contain `{count}` three times, Japanese once). The same values were confirmed in HEAD; neither this string nor the checker was changed.
- Built-server HTTP checks: 13/13 passed, including retired route methods, forged parameters, safe redirects, production mock denial with the mock flag true, encoded Tarbo payment rejection, invalid fresh-checkout input and unauthenticated order access.
- Chrome checks against the built server passed: English old success and Japanese old failure URLs with forged `status=succeeded` show only neutral Shopify guidance; old `/checkout` drops an external redirect parameter and renders `/cart`. Nonempty-cart and duplicate-click behavior are covered by automated component/composable tests, not a live browser payment.
- Read-only Shopify Storefront `shop.primaryDomain.host` query succeeded and matched the configured development store host. No cart/order/payment mutation was performed. Actual hosted checkout/account URL hosts still require test-store acceptance where additional domains are used.
- Security review findings were resolved: bind account order requests to the initiating customer session and keep checkout errors visible when cart refresh empties the cart. Follow-up review found no remaining issue in these changes.
- Live Shopify payment lifecycle: not executed as part of local implementation; remains a pre-release acceptance requirement.


## Runtime store-domain regression (2026-09-10)

Live cart preparation reproduced HTTP422 although Shopify returned a nonempty cart, the same cart ID and the configured shop's HTTPS checkout URL. The runtime environment retained `https://` in `NUXT_SHOPIFY_STORE_DOMAIN`, overriding its build-time normalized value; the exact-host validator consequently rejected the store configuration. The validator now reuses the Storefront client's domain normalization for this deployment-owned setting only. Additional allowed hosts still require exact bare hostnames, and returned checkout URLs still undergo the same scheme/host/credential/port validation.

Two URL-shaped store regression cases failed before the fix. Afterward, all 39 tests across checkout URL validation, server preparation, runtime configuration and customer-order links passed. A separate one-item diagnostic cart was used to reproduce the issue; no payment, order creation or customer contact information was submitted. Live post-fix verification is recorded in the development log.
