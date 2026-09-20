# 17TRACK native shipment history

The Nuxt storefront reads Shopify fulfillment tracking numbers and renders 17TRACK carrier events inside guest and customer order details. The existing Shopify 17TRACK app can continue operating independently. Installing that app does not establish that its registered shipments are available in the API account.

## Configuration

Set these **private server** environment variables on each serving instance:

- NUXT_SEVENTEEN_TRACK_API_KEY: API account key. An empty key disables native tracking enrichment and retains the existing carrier links. Never use a NUXT_PUBLIC variable.
- NUXT_SEVENTEEN_TRACK_CARRIER_CODES: optional JSON mapping from Shopify carrier/company labels to official numeric 17TRACK carrier codes. Matching ignores case and surrounding whitespace. The current shop's 4PX label maps to official code 190094, verified against the directory on 2026-09-20; configure e.g. NUXT_SEVENTEEN_TRACK_CARRIER_CODES='{"4PX":190094}' for that fulfillment label. Use the official carrier directory to verify values. Both raw JSON strings and Nitro's decoded runtime objects are accepted. Invalid JSON/codes cause tracking to be unavailable without breaking the order.

The existing guest-order security guard also requires a nonempty private NUXT_SECURITY_RATE_LIMIT_KEY; generate a random secret for each environment. The local missing key was generated during acceptance. Keep production CAPTCHA and origin/rate-limit protections enabled.

Shopify's private NUXT_SHOPIFY_STORE_DOMAIN must use the canonical *.myshopify.com host required by the existing Admin client, not a custom storefront domain. The local custom-domain mismatch was corrected after confirming Shopify.shop on the public shop page and successfully reading the shop's orders.

The development key belongs in the ignored .env.development. Configure the production key separately and restart the server after configuration changes. No credential is committed or rendered in the browser.

## Data flow and access control

Guest: POST /api/shopify/orders/track → existing Origin/body/rate-limit/Turnstile checks → exact Shopify order number (or checkout receipt ID), email and 60-day window verification → shipment enrichment → GuestOrderDetail.

Customer: GET /api/shopify/account/orders/:id → bound customer session → Shopify customer/order ownership check → existing order data/actions → shipment enrichment → CustomerOrderView.

With the owner's authorization, guest detail reads also fetch the order shipping postal code, country code and phone server-side. Only the last four phone digits are retained in a separate registration context; it is never attached to the guest response. Customer detail reads use the already ownership-verified shipping address. Only validated postal/country/last-four values are sent on registration, never the full phone, name, street address or email. Missing/unsupported carrier parameters still produce a needs-info state. Disabling the API key also disables the additional guest address query.

The shared ShipmentTimeline component accepts normalized props and makes no API requests. There is no public endpoint accepting arbitrary tracking numbers. Order lists do not register shipments; only authorized detail reads do. Cancelled fulfillments and empty tracking numbers are skipped.

## API behavior

Uses the official v2.4 API over HTTPS, server-only 17token authentication, Nuxt-compatible $fetch, a four-second transport timeout, no automatic HTTP retries and no redirects.

1. Query gettrackinfo first, in batches of at most 40.
2. Register only numbers explicitly rejected with -18019902 (not registered). Registration consumes the API account's quota. -18019901 (already registered) is treated as an idempotent success.
3. Newly registered numbers show a pending state until 17TRACK has collected carrier events. A later order refresh retrieves the results. No automatic page polling or CAPTCHA replay occurs.
4. Unknown/ambiguous carriers or missing carrier-required information show a needs-info/unavailable state. Same-number results from multiple carriers are never arbitrarily selected. A configured carrier mapping can disambiguate them.
5. HTTP/API/auth/quota errors do not trigger registration. Successful parcels remain visible when another parcel fails. Existing Shopify statuses and carrier links remain available.

Registration requests English carrier output with translation_mode=UseDefaultLang. It does not enable paid third-party translation, carrier real-time requests, email notifications, deletions or re-tracking. UI labels support English, Japanese and Korean; carrier descriptions retain their original language unless a matching translation was returned.

The service merges all providers' event lists, removes exact duplicate time/description/location entries and sorts timestamped events newest first. Missing or invalid timestamps are not invented. Parsed timestamps display explicitly in UTC; raw carrier dates remain labeled as supplied. The public adapter selects only status, carrier code, last carrier sync time and timeline events. Upstream recipient addresses, telephone numbers, tags and raw errors are not returned.

## Caching and deployment

Within each Node process: successful timelines are cached for five minutes; pending/error states for one minute. Concurrent requests for the same number/company share work. Cache and remembered carrier bindings are bounded to 1,000 entries. API requests are spaced 350 ms per endpoint; an overloaded queue fails quickly, and HTTP 401/429 triggers a one-minute cooldown.

This matches the current single-process Node deployment. Multiple workers/instances or other applications using the same API key need a shared rate limiter/cache, or dedicated keys, before scaling. A server restart clears local caches; querying gettrackinfo before registration prevents an existing remote registration from being recreated. Avoid deleting API records: registering deleted numbers again consumes quota.

This version retrieves the provider's stored tracking information on authorized order reads. It does not install a 17TRACK webhook or bulk-import old orders. 17TRACK's carrier refresh cadence is independent of the storefront cache; refreshing the page does not force a fresh carrier fetch.

## Verification

- Unit coverage: null/malformed tracking data, all-provider merge, safe text rendering, duplicate registration, simultaneous lookups, carrier ambiguity, partial failures, batching, transport limits and authorization ordering.
- Existing guest HTTP, CAPTCHA, privacy header and customer session-binding tests remain applicable.
- Run pnpm test, pnpm typecheck, pnpm i18n:check and pnpm build:dev. For an environment whose local site URL is rejected by the existing production-build guard, set NUXT_PUBLIC_SITE_URL=https://ozero.com for the build process only.
- Read-only live connectivity check: node scripts/seventeen-track-smoke.mjs --live (uses .env.development); optionally pass --env .env.production. This never registers shipments and does not output credentials or tracking numbers.
- Manual acceptance: an authorized shipped order with a real tracking number must show pending on first registration, then the carrier timeline after synchronization; verify each parcel, guest lookup and customer account on desktop/mobile and each locale. Wrong order/email/session must never invoke 17TRACK.

2026-09-20: the configured development API key passed the real v2.4 read-only list check (initially zero API records). Shopify read-only readiness found eight recent orders and one active tracking record. That existing 4PX shipment was accepted by the real registration API after configuring carrier 190094. The final built guest endpoint returned HTTP 200, timeline state pending, carrier status NotFound and zero events for this registered shipment. Carrier history has not yet been supplied for this number, so live event rendering cannot be claimed; full event rendering was verified with fixtures. Guest response checks confirmed that email and shipping address were absent. No bulk import was performed.

Automated verification: tracking/guest/account focused suite passed (84 assertions before the two added Nitro JSON regression cases; those two cases also passed), TypeScript, changed-file ESLint, i18n consistency and production build passed. Playwright verified four parcel states and all twelve fixture events in English/Japanese/Korean at 390px and 1440px, without horizontal overflow. The browser bundle scan found no API key. Full regression passed with the CI command (276 files / 1,877 tests; exit 0). Earlier local native-loader runs had intermittent nuxt-schema-org teardown errors; the standard CI invocation completed cleanly.

The live acceptance server is loopback-only and temporarily disables interactive CAPTCHA for the process; it retains origin, rate-limit and exact order/email verification. No CAPTCHA configuration was changed in environment files or production. Production releases use the repository GitHub Actions workflow, immutable images and server environment snapshots.

## Official references

- [17TRACK v2.4 API, registration, error codes, rate limits and tracking schema](https://api.17track.net/zh-cn/doc)
- [17TRACK carrier code directory](https://res.17track.net/asset/carrier/info/apicarrier.all.json)
- [17TRACK: querying gettrackinfo without a webhook](https://help.17track.net/hc/en-us/articles/37470032453529-What-is-a-webhook-How-to-configure-it)
