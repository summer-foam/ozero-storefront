# Embedded merchant request review

The app page is `/shopify/account-requests` (also localized at `/ja/shopify/account-requests`; Shopify's `locale=ja` query selects Japanese). It uses no storefront layout, customer cookie, marketing UI, or local/session-storage token. All request data is fetched after browser authentication; no merchant records enter server-rendered HTML.

## App Bridge and installation

Set the Shopify app's HTTPS application URL to the merchant page and enable `embedded = true` in the app configuration, then release/re-authorize the app using the normal deployment process. The page needs public `NUXT_PUBLIC_SHOPIFY_APP_CLIENT_ID` equal to the server-side Admin app client ID. The client secret remains private. The existing merchant backend verifies App Bridge identity and exchanges it for an **online** token so Shopify staff permissions apply.

The rendered HTML puts the `shopify-api-key` meta tag before Shopify's official `https://cdn.shopify.com/shopifycloud/app-bridge.js` script, following [the App Bridge setup contract](https://shopify.dev/docs/api/app-home/latest/apis). Each API request obtains a fresh `window.shopify.idToken()` and sends it only to the same-origin merchant endpoint. Shopify documents short-lived tokens and recommends retrieving one for every request in [the token exchange guide](https://shopify.dev/docs/apps/build/authentication-authorization/implement-token-exchange).

Open the page through the installed app in Shopify Admin. Opening it directly shows a staff-session notice and makes no merchant API request. The App Bridge script and token acquisition are bounded; a missing SDK or unavailable staff session does not leave the page loading forever. Configuration changes and installation/deployment are not performed by the local test suite.

## Framing and page security

`server/middleware/merchant-embedding.ts` adds `Content-Security-Policy: frame-ancestors https://<configured-shop>.myshopify.com https://admin.shopify.com;` only for the merchant page. The allowed shop comes from private runtime configuration, never from a caller's `shop` query. Invalid configuration emits `frame-ancestors 'none'`. Responses are private/no-store, noindex/nofollow, and no-referrer. Existing non-framing CSP directives are preserved. This follows [Shopify iframe protection guidance](https://shopify.dev/docs/apps/build/security/set-up-iframe-protection).

Ensure your reverse proxy/CDN does not replace this header with a wildcard, `X-Frame-Options: DENY`, or `SAMEORIGIN` on this page. A broader `script-src` policy must allow `https://cdn.shopify.com` and the site's own Nuxt assets. Do not cache or prerender the merchant page or merchant API responses. This is a single-store deployment; installing into more stores requires per-installation configuration and authorization.

## Staff workflow

The paginated list shows the action, current request state and order number. Detail includes customer ID, current order total/currency, payment/fulfillment status, request reason, item IDs/quantities, proposed address, exchange variant or shipment identifiers, and a validated link to the native Shopify order. Staff should review that order for full current product/customer context before a decision.

Only pending requests offer approval/rejection. The screen requires an explicit confirmation and optional staff note. Approved, processing and uncertain requests offer reconciliation, never a second approval. If a decision response is lost, the browser blocks another decision on that request until reconciliation. The server remains authoritative for ownership, inventory, refundable quantity, native workflow progression and duplicate prevention. A successful submission is displayed using the returned request state; it is not assumed to be a completed refund or return.

An expired or forbidden staff session clears previously loaded customer/order data from the screen. All POSTs disable automatic retries. Staff can refresh the list or load the next page; tokens are never cached. Backend requests are independently authenticated on each call.

## Checks before release

Local tests cover fresh tokens, expired-session data clearing, uncertain-outcome replay prevention, concurrent decisions, response binding, pagination, preserved merchant context, approval confirmation, stale/busy action gating, unsafe-link suppression, and frame-policy allowlisting. They use fixtures and do not perform Shopify writes.

Run a real embedded acceptance check after configuring the app: inspect server-rendered meta/script order and response CSP, open with allowed and restricted staff users, navigate all request states in English/Japanese at desktop and phone widths, and approve only explicitly authorized test requests. Validate the corresponding native Shopify state and re-open the application to test recovery.
