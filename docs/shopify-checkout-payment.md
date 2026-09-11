# Shopify checkout and payment boundary

Updated 2026-09-11. This supersedes the local checkout bridge and direct Stripe/PayPal integration plans.

## Customer flow

Cart Checkout waits for pending cart writes, updates the buyer's current market, binds the verified customer session (or clears the previous identity for guests), requests a fresh cart through `POST /api/shopify/checkout`, validates the Shopify checkout URL on the server and opens Shopify Hosted Checkout. Both identity update and fresh cart query forward a trusted buyer IP. Session changes during preparation stop navigation. See [checkout authentication and ingress configuration](shopify-checkout-authentication.md). The local `/checkout` form and PayPal Express button have been removed. `/checkout` and `/ja/checkout` redirect temporarily to their locale cart, discarding legacy query parameters.

Shopify collects contact/delivery/payment details and determines final amounts, shipping, tax, currency, payment methods and the order result. Shopify's own configured PayPal option is unaffected. The storefront does not create payment intents or capture money.

The preparation endpoint accepts only a cart ID in its body and requires the current `X-Ozero-Session` binding (`guest` for anonymous checkout) plus the configured storefront Origin. Caller-provided amount, status, customer identity or redirect URL never determines the response. An invalid/missing cart returns 400, invalid Origin returns 403, missing/stale session binding returns 409, unusable cart/checkout URL returns 422, missing Shopify/buyer-IP configuration returns 503, and upstream errors return a sanitized 502. Responses are private/no-store. A navigation or an expired cart is never treated as proof of payment.

## Retired interfaces

`/api/checkout/create`, `/api/payment/express` and `/api/payment/status` return HTTP 410 with `data.code = LEGACY_PAYMENT_DISABLED` in every environment. Middleware covers alternate methods as well. These paths do not read transaction input or execute any old mock contracts. Do not restore these handlers during rollback.

The Tarbo proxy rejects PayPal, stripePay, PaySsion, payment and checkout groups, plus order creation, payment-method update, payment state/success queries and ShoppingCart/CheckOutCart. Paths are decoded/validated before the retirement check; excessive encoding, traversal, ambiguous separators and unsafe syntax are rejected. Other existing Tarbo consumers remain unchanged. This protects this storefront's proxy, not the independent legacy backend service itself.

`/api/mock/**` is available only in Nuxt development with an explicit true mock flag; production builds return 404 regardless of the flag. Product fixture mode never grants checkout capability. Local payment simulation has no HTTP entry point and the browser Stripe/PayPal SDK dependencies are removed.

## Real order status and access

Authenticated customers use `/api/shopify/account/orders` and `/api/shopify/account/orders/:id`. These request Shopify Customer Account data and validate the requested order ID/customer ownership. Unknown or inaccessible orders are not accessible through an Admin API fallback. The existing account route may reconcile its local after-sales ledger through reads; displaying financial status does not invoke payment mutations.

Order requests must include the current `X-Ozero-Session` binding. Missing or stale binding returns 409 before order data is read; the account client clears private data and asks for a reload. An absent authenticated session returns 401. This prevents an in-flight request from silently using a different account after a session switch.

The adapter exposes Shopify `financialStatus` as a stable enum: PAID, AUTHORIZED, PENDING, PARTIALLY_PAID, PARTIALLY_REFUNDED, REFUNDED, VOIDED, EXPIRED, or UNKNOWN. An authorization is not a completed collection. Network failure is an error, not PAID. Cancellation and fulfillment are separate facts.

Authenticated order detail displays separate validated links for `statusPageUrl` and, when eligible, `paymentCollectionUrl`. Guests can use Shopify's hosted status page or the storefront's [read-only guest lookup](guest-order-lookup.md), which requires order name + checkout email and only reads the preceding 60 days. Guest responses do not expose payment/status capability links.

`/payment/success` and `/payment/failed` show neutral localized guidance; they do not read query parameters or call payment APIs. Standalone `/orders/:number` links prefill the read-only guest lookup; the shopper must enter the checkout email. No return URL can trigger a purchase event, clear the cart as paid or generate another order.

## URL configuration

- `NUXT_SHOPIFY_STORE_DOMAIN`: existing Shopify store setting; a bare host or the existing URL-shaped setting is normalized to its exact host at the validation boundary. Nitro environment overrides can bypass build-time normalization.
- `NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS`: optional comma-separated exact additional hosts verified for this store's checkout or account status pages, e.g. `checkout.example.com,account.example.com`.
- No URL schemes, wildcard domains, credentials, paths or ports in the additional-host list. An unknown host is rejected. Do not add a host merely because a browser request suggests it.
- HTTPS required; credentials, unexpected ports, whitespace/control characters and backslashes rejected. Shopify's opaque path and parameters are preserved.

Only the deployment operator configures additional hosts after verifying the real Shopify returned hosts. Missing a needed host fails closed. Browser caches are not sources of trusted checkout URLs. Keep cart secret keys, customer tokens and sensitive order-link parameters out of logs, analytics and shared screenshots.

## Operations

Ship frontend and server retirement together. If staged, deploy server rejection first. On outage disable checkout or restore a verified hosted-checkout build; never restore mock-success responses. Monitor sanitized error codes/counts for 410, checkout preparation and account read failures. No new payment database/webhook or financial write permission is introduced by this change.

See [verification checklist](shopify-checkout-payment-testing.md) and [implementation plan](superpowers/plans/2026-09-10-shopify-payment-entry-retirement.md).

## Shopify references

- [Cart checkout URL](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage#step-7-retrieve-a-checkout-url)
- [Customer Account Order](https://shopify.dev/docs/api/customer/latest/objects/Order)
- [Financial status enum](https://shopify.dev/docs/api/customer/latest/enums/orderfinancialstatus)
- [Hosted order status page](https://shopify.dev/docs/apps/build/customer-accounts/order-status-page)
