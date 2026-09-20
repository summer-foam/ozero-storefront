# Shopify guest order lookup

Guests can query Shopify orders without signing in at `/orders/track` or `/orders/:orderNumber` (and their `/ja` equivalents). Manual lookup requires the order number and the email saved on that order. Checkout Kit can provide an order ID plus checkout email for automatic lookup in the same tab; see [checkout tab sessions](guest-order-checkout-session.md). Only orders created in the preceding 60 days are available. This flow has no Tarbo or mock fallback and performs no order/payment mutations.

## Data flow

```text
app/pages/orders/{track,[orderNumber]}.vue
  -> composables/useGuestOrderLookup.ts
  -> services/api/guest-order.ts
  -> POST /api/shopify/orders/track
  -> server/utils/shopify/guest-order-guard.ts
  -> server/utils/shopify/guest-order.ts
  -> existing Shopify Admin client
  -> services/adapters/shopify-guest-order.adapter.ts
  -> types/guest-order.ts
  -> components/order/GuestOrderLookup.vue + GuestOrderDetail.vue
```

Pages own query orchestration; components accept stable typed props and emit form events. Changing an input or route clears results. Older in-flight responses cannot restore cleared data or replace the latest lookup.

## HTTP contract

`POST /api/shopify/orders/track`, `Content-Type: application/json`:

```json
{"orderNumber":"#1001","email":"shopper@example.com","captchaToken":"optional-future-vendor-token"}
```

The response is a `GuestOrder` with name, creation/cancellation dates, separate payment and fulfillment states, items, current totals in the original presentment currency, and all available shipment tracking records. Money stays decimal strings until display. Original unit prices are labeled before discounts; current subtotal already includes discounts. Current quantities and originally ordered quantities are shown separately when different. Carrier links must use HTTPS without embedded credentials. Canceled fulfillments are omitted from the public shipment list.

No email, name/address/phone of the customer, customer ID, order ID, payment link, Shopify status-page capability URL, or order action is returned. Item/fulfillment IDs remain only as stable UI keys. There is no continue-payment, confirm-receipt, cancellation, refund or return action on these guest pages.

Error codes: 400 invalid input; 403 rejected origin/verification; 404 no exact accessible recent match; 413 body too large; 415 non-JSON; 429 rate-limited; 502 upstream/incomplete data; 503 missing configuration or unavailable CAPTCHA adapter. Missing, mismatched, old and ambiguous orders share the same 404 response. Raw upstream errors are never returned or logged.

## Matching and bounds

- Trim the order name; ignore one optional leading `#` and case, retaining merchant prefixes and suffixes. Accept at most 64 characters. A Shopify confirmation number is a different identifier; use the order name from the notification.
- Trim/lowercase the email and compare against `Order.email`, not the customer's current profile email. Email is mandatory on the server as well as in the UI.
- Escape Shopify search values, then exact-check results. Search is not an authorization check. More than one exact match, or a truncated candidate search, fails closed.
- Add a `created_at` filter and independently enforce `now - 60 days <= createdAt <= now`. The boundary is inclusive and is checked on every detail page even if the app has broader historical-order permissions.
- Search at most 10 candidates. Read up to 10 pages of 100 line items and 100 fulfillments. Verify fulfillment count/precision and item cursor progress. Incomplete or inconsistent snapshots fail rather than silently displaying partial data.

## Privacy and rate limits

Credentials travel in the POST body only. Pages never read or auto-submit a URL email, and both server and client middleware strip legacy email query parameters. Order-number prefills support `?orderNumber=1001` and `?order=1001`; `/orders/1001` prefills the same form. Manual lookups still require the email again after refresh. Checkout-derived identity and verified results are retained only in the current tab’s sessionStorage, so completed-checkout lookups survive refresh/back navigation; normal tab close ends that session. Emails are not written to cookies, localStorage or query history. Browser session restoration exceptions and fresh-status behavior are documented in [checkout tab sessions](guest-order-checkout-session.md).

Pages/API responses, including failures and redirects, use `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer`. Guest route rules also set `robots: false`: otherwise the installed robots module can overwrite a manually configured header. Pages also emit noindex/referrer metadata. Deployment logging must not record request bodies or legacy email query strings; a URL already sent to an ingress server cannot be retroactively removed by the application redirect.

Requests are JSON-only, limited to 4096 actual bytes (including chunked bodies), and reject cross-site or mismatched browser origins. `NUXT_PUBLIC_SITE_URL` must match the public storefront origin. Non-browser requests without an Origin remain subject to lookup checks and limits.

Per Node process: 30 requests per socket IP per 15 minutes, 10 per normalized email per 15 minutes, and 300 total requests per minute. Bucket keys are hashed; the map is bounded. HTTP429 returns `Retry-After: 900`. Failed attempts consume limits. Caller-controlled `X-Forwarded-For` is never trusted. Behind a reverse proxy the socket-IP limit is shared by that proxy's shoppers: configure trusted ingress rate limiting for real client IPs and use a distributed limiter before scaling to multiple workers/instances. The built-in limits are not a CAPTCHA substitute.

## Reserved CAPTCHA integration

`NUXT_GUEST_ORDER_CAPTCHA_PROVIDER=none` is the default. No vendor script, widget, key, or verification request is installed in this delivery. Do not advertise human verification as enabled.

The extension points are:

1. `GuestOrderLookupInput.captchaToken` and the `captcha` scoped slot on `GuestOrderLookup.vue`. The slot receives `setToken`, `resetKey`, and `pending`. A future widget calls `setToken` on success and resets when `resetKey` changes. Edits and every submission discard tokens; retries must obtain a fresh token.
2. `GuestCaptchaVerifier = (token, { ip }) => Promise<boolean>` in `guest-order-guard.ts`. Implement the chosen vendor privately with a timeout, server secret, expected hostname/action, expiry and replay checks. Pass that verifier as the fourth argument to `verifyGuestOrderCaptcha` at the route seam. Do not accept vendor names, secret keys or verification destinations from the request.
3. Only then set the provider setting to the selected adapter name. Any provider other than `none` without an installed verifier returns HTTP503 before accessing Shopify; invalid/missing verified tokens return HTTP403.

## Shopify configuration

Reuse the configured store domain and private Admin token or installed-app client credentials (`server/utils/shopify/admin.ts`). Use Admin API 2026-07. The app needs `read_orders` and access to the order email as protected customer data. Confirm shipment access with the configured app. `read_all_orders` is not required for this feature and does not extend its 60-day window. Missing scopes must be resolved by installing/authorizing the app with the appropriate permissions; do not fall back to Tarbo, mocks, or order-number-only access.

References: [orders query](https://shopify.dev/docs/api/admin-graphql/2026-07/queries/orders), [Order and 60-day access](https://shopify.dev/docs/api/admin-graphql/2026-07/objects/Order), [Fulfillment](https://shopify.dev/docs/api/admin-graphql/2026-07/objects/Fulfillment).

## Verification

Run the guest service/guard/HTTP, composable, API and component suites, plus `test/unit/config/legacy-commerce.test.ts` and the payment-result regression suite. Full checks: `pnpm test`, `pnpm typecheck`, `pnpm build:dev`, `pnpm i18n:check`.

Against a running built server, run `node scripts/shopify-guest-order-smoke.mjs` (defaults to `http://127.0.0.1:4178`, overridden with `GUEST_ORDER_SMOKE_BASE_URL`). It verifies both routes/locales, actual private/robots/referrer headers, legacy email cleanup, invalid input and cross-origin rejection. It sends no valid lookup or Shopify write.

Set `GUEST_ORDER_SMOKE_LIVE=1` to additionally submit a synthetic nonexistent order/email through the built endpoint. This read-only check requires configured Shopify credentials and asserts HTTP404 plus all privacy headers. It catches missing authorization (HTTP502) and the Nuxt global error renderer overriding `Cache-Control` on thrown 404s. The route sends its sanitized error JSON directly to preserve `private, no-store`.

### Live permission check — 2026-09-10

The initial development app token had only `write_customers`; the actual guest search returned `ACCESS_DENIED`. CLI inspection confirmed that the already-active `ozero-account-20260910` version declared the required scopes, while the store installation was still using the previous grant. No replacement app version was needed or published in this authorization follow-up.

After the store authorization updated, a fresh client-credentials token succeeded. `currentAppInstallation.accessScopes` confirmed `read_orders`, and an actual recent-orders query returned data without GraphQL errors. The grant also includes the account application's existing order/return write scopes; guest lookup still executes only queries and never invokes those capabilities. No `read_all_orders` scope was granted or required.

The exact guest detail document also returned a normal null result for a nonexistent order ID without GraphQL errors. The store had no queryable orders in the preceding 60 days, so positive order/email matching and real parcel rendering remain pending a recent test order. Empty/null results do not validate protected email or shipment fields on a real order. No orders were created or modified for this check.

Long-running server instances cache client-credentials tokens until expiry. Restart the relevant instance after a scope update if it still reports the old grant; fresh instances obtain the updated permissions automatically.

Authorization follow-up verification passed: 6 focused HTTP/API regression tests, `pnpm typecheck`, `pnpm build:dev`, and the built-server smoke script with `GUEST_ORDER_SMOKE_LIVE=1`. The real Shopify-backed lookup returned the expected sanitized HTTP404 with `private, no-store`, `noindex, nofollow` and `no-referrer`; both English/Japanese routes and legacy email cleanup also passed.

### Completed local verification — 2026-09-10

- Final `pnpm test`: **171 files, 909 tests passed**. Tests include real local H3 HTTP requests, exact ownership/window checks, incomplete data, stale results, read-only rendering and body-only API credentials.
- `pnpm typecheck` and final `pnpm build:dev`: passed. Rebuilding while the temporary preview held a Windows native-module file lock initially failed; stopping that preview and rebuilding resolved the lock.
- Both GraphQL operations passed Shopify's schema validator. This validates shape, not installed authorization.
- `node scripts/shopify-guest-order-smoke.mjs`: passed against the final built server for both routes/locales, actual noindex/no-store/no-referrer headers, email cleanup and HTTP400/403 rejection. This script caught the robots module overriding the initial manual header; `robots: false` route rules corrected it.
- Chrome: English form and required-field validation passed; Japanese `/orders/1001?email=...` redirected to the clean URL, prefilled only the order number, and showed an empty email field. A final browser submission check was interrupted by another extension UI; no successful live order query is claimed.
- New guest English/Japanese translations: all 64 keys and interpolation placeholders matched. Repository-wide `pnpm i18n:check` remains failing at the pre-existing `commerce.search.resultCount` plural-placeholder mismatch; the same mismatch exists in HEAD.
- Focused independent read-only code review found no remaining actionable issue; the later actual-header regression was fixed and checked over HTTP.

Manual acceptance:

- Open both routes in English and Japanese; confirm no login redirect, order prefill and no auto-query from a URL email.
- Enter a recent test order's exact number/email; verify separate payment/shipment states, all items/parcels, original currency, current totals and no write actions.
- Try the wrong email/number, a prefix-only name, unknown mock order and an order older than 60 days; confirm no disclosure or fabricated result.
- Retry after an error and change an order while a response is pending; old details must disappear.
- Check request bodies and page/API headers. Enable an unconfigured CAPTCHA provider and confirm HTTP503 without a Shopify request.

Implementation plan: [2026-09-10 Shopify guest orders](superpowers/plans/2026-09-10-shopify-guest-orders.md).
