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

The storefront read path retrieves the provider's stored tracking information on authorized order reads. Optional background synchronization is described below; it is disabled by default and does not implicitly bulk-import old orders. 17TRACK's carrier refresh cadence is independent of the storefront cache; refreshing the page does not force a fresh carrier fetch.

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

## Optional 17TRACK → Shopify background synchronization

The implementation is separate from the existing guest/customer timeline. It automatically registers Shopify tracking records and writes supported carrier milestones to the current Shopify fulfillment. See the [design](superpowers/specs/2026-09-21-tracking-sync-design.md) and [implementation plan](superpowers/plans/2026-09-21-tracking-sync.md).

**Current production scope (2026-09-22): all accessible existing and future orders.** The test fulfillment allowlist is empty. The initial boundary `2026-09-13T02:31:16Z` comes from the oldest accessible order observed before activation. Orders begin tracking when they have an active fulfillment with a tracking number. The installed app does not have `read_all_orders`; Shopify's default 60-day historical order access limit still applies.

### Private configuration and deployment

| Variable | Purpose |
| --- | --- |
| `NUXT_SEVENTEEN_TRACK_SYNC_ENABLED` | `false` by default. Enables both webhook ingestion and the background worker. |
| `NUXT_SEVENTEEN_TRACK_SYNC_SINGLE_PROCESS` | Must be `true` after confirming exactly one Node process owns the persistent directory. Multiple containers, worker processes and overlapping deployments are unsupported. |
| `NUXT_SEVENTEEN_TRACK_SYNC_DIRECTORY` | Persistent encrypted queue/association directory. Local default `./.data/tracking-sync`; the deployment wrapper pins `/app/.data/tracking-sync` under the existing data volume. |
| `NUXT_SEVENTEEN_TRACK_SYNC_SECRET` | Dedicated random secret, at least 32 characters. Back it up separately; do not rotate it without migrating the encrypted records. |
| `NUXT_SEVENTEEN_TRACK_SYNC_FULFILLMENT_IDS` | Optional comma-separated `gid://shopify/Fulfillment/...` allowlist. While set, only these records can be registered or written; historical discovery is disabled. Recommended for initial acceptance. |
| `NUXT_SEVENTEEN_TRACK_SYNC_WEBHOOK_SHOP_DOMAIN` | Optional original `shop.myshopifyDomain` for strict webhook header matching when the API hostname is a renamed alias. Leaves API routing and queue namespaces unchanged. |
| `NUXT_SEVENTEEN_TRACK_SYNC_SINCE` | Required when the allowlist is empty. Exact UTC timestamp, e.g. `2026-09-21T00:00:00Z`. Only fulfillments created at or after this boundary are enrolled. Choose the intended rollout start, not an arbitrary historical date. |

Also configure the existing private 17TRACK API key, carrier mapping, Shopify domain/credentials and Shopify app client secret. Never put credentials in public runtime config. An enabled incomplete configuration fails startup. Mock storefront mode disables synchronization. App permissions declared in the repository are not evidence that a running installation has been granted them.

### Activation sequence

1. Obtain the actual test fulfillment GID from the designated Shopify order. Confirm its current tracking number and carrier. Do not use an unrelated recent order as a test.
2. Install/update the existing OZERO Shopify app configuration: `shopify/newsletter/shopify.app.toml` adds `write_fulfillments` and a dedicated `fulfillments/create` / `fulfillments/update` subscription at the absolute URL `https://ozero.com/api/shopify/webhooks/tracking`. Relative URIs are appended to the application URL, which includes `/shopify/account-requests` in this app. Retain the separate account-order subscription. Validate with `shopify app config validate --json`; deploy the app config and approve the requested scope in the store as required. Existing static access tokens may need reauthorization/replacement.
3. Deploy the Nuxt code with persistent `.data` mounted, one worker process, a generated sync secret, and the test fulfillment allowlist. Enable the sync flag. Restart after changes. No extra database or external queue is required for this deployment size.
4. In the 17TRACK API dashboard set the Webhook URL to `https://ozero.com/api/webhooks/seventeen-track` (use the actual deployed storefront origin for another environment). There must be no interactive CAPTCHA, browser challenge, or login requirement on either webhook route. Keep HTTPS and the application signature checks. Run the dashboard test; it must send a supported signed v2.4 notification to pass application validation.
5. The worker recovers on startup and checks work every 30 seconds. It enrolls the allowlisted fulfillment, queries `gettrackinfo`, and registers only explicitly missing numbers. Registration uses API quota. It does not send 17TRACK email or enable paid real-time/translation calls.
6. Use a real provider update or 17TRACK's `/push` operation for the registered test number. Observe HTTP 200 ingestion, then the corresponding Shopify shipment event with an `OZERO 17TRACK ...` marker. The marker contains a deterministic hash, not the tracking number. A NotFound response or a shipment without a timestamped milestone cannot prove live status propagation; wait for actual data. Do not fabricate delivery on a real order.
7. Re-send the same notification and verify no duplicate event. Check partial delivery for a multi-number fulfillment and failure/restart recovery in automated tests.
8. After test acceptance, remove the allowlist and set the intended UTC start time. New/updated fulfillment notifications enqueue work immediately; hourly overlapping, paginated order discovery repairs missed Shopify callbacks. Only orders accessible under the app's installed permissions are discoverable (normally the recent 60-day order window without `read_all_orders`).

### Processing rules

- Raw webhook bodies are verified before parsing. 17TRACK uses SHA256 of exact raw body bytes + `/` + API key; Shopify uses its HMAC header and the configured shop domain. Both routes cap bodies at 2 MB while reading and acknowledge only after encrypted durable enqueue. Disabled routes return 503. Missing/invalid signatures return 401.
- Callback payloads are signals. Only number/carrier or a fulfillment GID is retained; provider tags never select an order. Unknown signals wait up to seven days for an association. Shopify records and 17TRACK stored results are re-read before any mutation, making duplicate/out-of-order callbacks harmless.
- Valid explicit carrier bindings are retained. Ambiguous carriers, rejected registration, missing tracking parameters and missing event timestamps block the affected aggregate state; the existing storefront can still show its richer raw timeline. Private postal/country/phone-last-four registration context is never stored in the queue.
- Mapped milestones: InfoReceived → CONFIRMED, InTransit (including PickedUp/Departure/Arrival) → IN_TRANSIT, OutForDelivery → OUT_FOR_DELIVERY, AvailableForPickup → READY_FOR_PICKUP, timestamped DeliveryFailure → ATTEMPTED_DELIVERY, Delivered → DELIVERED. Unsupported/unknown/expired/stopped states do not become delivery events. When an event has no stage, its own `sub_status` can identify the compatible main status; a conflicting explicit stage is not overridden. A milestone needs compatible real timestamp evidence; no server-receipt timestamp is substituted.
- Every current parcel must be known before publishing a fulfillment-level milestone. All must be delivered before DELIVERED. Equal-time forward aggregate transitions are permitted; older events and delivered-state regression are blocked. The worker rechecks Shopify cancellation, current tracking identities and latest events immediately before writing. There remains a narrow cross-system race if an external actor changes a fulfillment after that final read; Shopify provides no conditional compare-and-set for this mutation.
- At most 20 active jobs are processed sequentially per tick. Pending/no-data results refresh in five minutes, healthy active results in six hours. Errors back off from one minute to one hour. Finished/inactive records are retained for 90 days; designated test records remain available. This file-backed queue is for the existing single-process deployment, not a horizontally scaled fleet.

### Unknown outcomes, monitoring and rollback

The worker persists an outgoing intent before calling Shopify. It distinguishes explicit rejection (including HTTP 429 / GraphQL THROTTLED and mutation userErrors) from a timeout/unknown response. Explicit rejections retry with backoff. An uncertain write searches paginated Shopify event history for the deterministic marker. If found, it is acknowledged without another mutation. If absent, it stays `uncertain_write` for manual investigation instead of risking duplicate events. Never delete queue files to retry an unknown write; preserve the intent and inspect the corresponding Shopify event first. Recovery that requires declaring a write definitively not applied needs a deliberate operator/developer intervention; no public retry endpoint is exposed.

Sanitized `[tracking-sync]` warnings report background failures without payloads or credentials. The encrypted records contain `problem`, `attempts`, `dueAt`, last event and pending intent for operational inspection. Back up the directory and encryption secret together; do not copy ciphertext between stores (each store has a hashed subdirectory). Existing provider and Shopify rate limits still apply.

Warnings include `stage` (`discovery`, `job`, `reconciliation`, `scheduler`), a safe `reason`, and a per-category failure count. Each category logs its first failure and every tenth recurrence. Reasons distinguish Shopify authentication, access denial, throttling, GraphQL/transport/response errors, provider unavailability, storage error codes and uncertain writes. Raw exceptions and shipment/customer data are never logged. Retry and uncertain-write reconciliation rules still apply.

For `shopify_configuration` or `shopify_authentication`, check the configured API routing, server port forwarding and credentials. The API domain remains `shop.ozero.com`; on 2026-10-26 the operator identified accidentally disabled server port forwarding as the cause of the reported failure. A local direct probe alone does not establish the server's routing state. This change improves diagnostics; it does not verify production worker recovery or deploy changes.

To pause or roll back, set `NUXT_SEVENTEEN_TRACK_SYNC_ENABLED=false` and restart. Keep durable records and credentials for recovery. This pauses background registration and Shopify writes; existing authorized storefront queries remain available. Paused endpoints return 503, so disable the external subscriptions too for a prolonged shutdown. Existing Shopify events are not undone by disabling the feature. Shopify or installed apps may react to these fulfillment events through their configured notifications/automation; this integration adds no email sender of its own.
### 2026-09-21 verification

The background-sync implementation passed the full unit suite (283 files / 1,923 tests), typecheck, changed-file ESLint, deployment tests and `pnpm build:dev`. Four GraphQL operations passed the bundled local schema validator with telemetry disabled. An independent code review was completed and its important findings were fixed with regression tests.

The user-designated test order #1008 was checked read-only: one active 4PX fulfillment, registered API tracking number with carrier 190094, provider status NotFound and no timestamped event. Installed Shopify application scopes do not yet include write_fulfillments. Consequently no live event was written and no production activation is claimed. Live acceptance needs the installed scope updated and a genuine timestamped carrier result. Shopify app configuration validation passed on retry with valid=true and no issues after an initial transient socket hang up. Direct read-only Shopify/17TRACK API checks also succeeded.

### 2026-09-21 production rollout

- User authorized the Shopify permission update and production deployment. Shopify app version `ozero-6` was released with `write_fulfillments` and the dedicated tracking subscriptions. The production app's freshly obtained access token was checked after store approval and includes `write_fulfillments`.
- Storefront commit `70d2f72aafadcdd99be18f067664881a0b561bda` passed [GitHub Actions run 35581423892](https://github.com/summer-foam/ozero-storefront/actions/runs/35581423892): deployment tests, full unit suite, Linux production image build, isolated startup/SSR and production deployment. Release `70d2f72aafadcdd99be18f067664881a0b561bda-35581423892-1` went live at 2026-09-21 09:15 UTC. Image digest: `sha256:393bedd5f566bed4406d38c53d2ef4ccdbaeddce6d2093d15ebb4f03df6c7a02`.
- Synchronization is enabled for **order #1008 only**, fulfillment `gid://shopify/Fulfillment/6050065252487`. Historical discovery and enrollment of other orders remain excluded by the allowlist. One application process owns the mounted encrypted queue. The new encryption secret was generated on the server and was not printed or committed.
- Pre-change server configuration and release metadata are backed up in `/srv/ozero/backups/20260921T090435Z-tracking-sync/`. The existing release system also preserves the prior image/environment snapshot for rollback. Change `/srv/ozero/shared/storefront.env` and create a release to change activation settings; restarting an existing release keeps its old environment snapshot.
- Live verification: home page HTTP 200; both webhook routes reject unsigned requests with HTTP 401 and `Cache-Control: no-store`; signed acceptance probes for the actual allowlisted fulfillment/number return HTTP 200, including duplicates. After processing, exactly one job remains, with one carrier binding, zero retries and no fabricated Shopify shipment events. These probes are integration-generated notifications; they do not establish delivery from the external provider.
- The 17TRACK dashboard's small-package URL is `https://ozero.com/api/webhooks/seventeen-track`, version V2.4. The existing filter excludes NotFound. The provider accepted `/push` for the designated registered number, but `gettracklist` still reports `NotPushed`; the carrier result is still NotFound with no timestamped milestone. Real provider delivery and Shopify status mutation therefore still need genuine carrier data. Do not claim a real shipment event has propagated.
- After the user explicitly approved the two paths, Cloudflare custom ruleset version 19 added only `POST /api/webhooks/seventeen-track` and `POST /api/shopify/webhooks/tracking` under the existing `ozero.com` machine-endpoint exception. Read-back confirmed unchanged action parameters and every other rule unchanged. Managed WAF, rate limiting, DDoS protection and application signatures remain in place. The pre-change ruleset version 18 is backed up in ignored `tmp/tracking-sync-cloudflare-before.json`.
- Additional signed sample notifications reached the 17TRACK route and returned 200; one unmatched sample signal remains for normal seven-day expiry and cannot enroll an order. A simplified dashboard connectivity probe returned 400 because it did not satisfy the supported notification schema. The route deliberately requires both a valid signature and a valid v2.4 number/carrier signal. This is separate from the test shipment, which still has no actual carrier milestone; its provider-side push receipt remains NotPushed.

### Official-number acceptance follow-up (2026-09-21)

- The user requested official test numbers `123456`, `000000` and `111111`; all three were registered. A real `/push` was accepted for all three. Provider receipts at 14:02 UTC confirm HTTP 200 / Success for `123456` (carrier 100786, InTransit) and `000000` (carrier 100765, Delivered). `111111` (carrier 191047) is NotFound and remains NotPushed under the existing dashboard filter.
- Order #1008 was verified as `test: true`. Original tracking was backed up privately under `/app/.data/tracking-sync-acceptance/order-1008-before-official-test.json`. Tracking was changed through the logged-in Shopify admin with customer email notification disabled. The app does not request additional tracking-edit permissions.
- `000000` has delivery evidence from August, before this fulfillment was created, so the worker correctly withheld the stale delivery. The current acceptance number is `123456`, carrier Other, with a current timestamped InTransit event. Its event has a null stage and an explicit `InTransit_Other` sub-status; a regression fix supports this official format without inventing timestamps.
- Actual Shopify callbacks exposed a relative-URI 404. App version `ozero-7` changes only the tracking subscription to the absolute HTTPS URL and has been released. The correct route then returned 401 because the API uses renamed alias `ozero-store.myshopify.com`, while Shopify identifies the shop as `gv1j1n-cf.myshopify.com`. The dedicated webhook-domain override is set for the next storefront release; strict signature/shop validation remains enabled. Server configuration backup: `/srv/ozero/backups/20260921T140749Z-tracking-canonical-domain/`.
- Storefront fix `b7748f2253a6b9dc48bd27e246754ff8ec25cdb8` passed [GitHub Actions run 35610481241](https://github.com/summer-foam/ozero-storefront/actions/runs/35610481241) and is deployed. Local full regression passed (283 files / 1,925 tests), with typecheck, changed-file ESLint and `pnpm build:dev` successful; CI deployment tests, Linux build, startup/SSR and deployment all passed.
- Actual Shopify-generated callbacks returned HTTP 200 at 14:19:46 and 14:19:48 UTC after the domain fix. Order #1008 was briefly set to `111111` with customer notification disabled; the worker processed the NotFound result at 14:20:19 UTC and retained zero shipment events.
- After switching back to `123456`, the worker wrote exactly one `IN_TRANSIT` event. Its authoritative provider timestamp is `2026-09-21T05:56:38Z`, and its marker is `OZERO 17TRACK cd62f0dec508c06db2e22cc8624086334abd66192fdaeb8b8627623428992b12`. Shopify Admin visibly shows **运输中** with tracking number `123456`.
- Duplicate acceptance: a second real `/push` for `123456` returned provider receipt Success / HTTP 200 at 14:22:29 UTC. After the worker processed it at 14:22:51 UTC, Shopify still had exactly the same single event. The job had one binding, zero retries, no error or uncertain write, and last event IN_TRANSIT. Unmatched test signals expire normally after seven days.
- At the end of the 2026-09-21 acceptance, scope remained **#1008 only**. The three official test numbers remain registered, and the test order remains bound to `123456` / Other. Customer notification was disabled for each tracking-information edit; the integration itself adds no email sender. No automatic expansion to other orders or historical discovery was performed.

### All-order production activation (2026-09-22)

- User explicitly requested opening synchronization to all orders. The read-only preflight enumerated all 8 accessible orders and verified complete fulfillment lists. Only #1008 currently had an active fulfillment with a tracking number. No additional test order was created and no other order's tracking information was edited.
- Cleared `NUXT_SEVENTEEN_TRACK_SYNC_FULFILLMENT_IDS` and set `NUXT_SEVENTEEN_TRACK_SYNC_SINCE=2026-09-13T02:31:16Z`, covering all currently accessible orders and future fulfillments. The canonical webhook domain, signatures, single-process encrypted queue and existing event deduplication remain enabled. The only production environment changes were the allowlist and initial scan boundary.
- The previous environment and release metadata are backed up at `/srv/ozero/backups/20260922T012530Z-tracking-all-orders/`. Existing queue records and encryption keys were preserved.
- [GitHub Actions run 35675745518](https://github.com/summer-foam/ozero-storefront/actions/runs/35675745518) passed quality checks, production build, startup/SSR verification and deployment. Active release: `7a5e112bcdf5dc89bef9a642eaaa219d6deadd0e-35675745518-1`. No application-code changes were needed for this activation.
- Production read-back confirmed synchronization enabled, an empty allowlist and the intended boundary. Initial discovery completed at 2026-09-22 01:34:14 UTC with a null pagination cursor; its next scan is scheduled one hour later. The active job had one binding, zero retries and no error/uncertain intent. #1008 remained IN_TRANSIT with exactly its original single integration event.
- Local release health and the public homepage returned HTTP 200. Both public webhook endpoints still rejected unsigned requests with HTTP 401 and `Cache-Control: no-store`.
- New or updated fulfillment webhooks now enroll every eligible fulfillment; hourly discovery repairs missed callbacks. Unshipped/cancelled orders and fulfillments without usable tracking do not receive invented shipment events. Historical access beyond 60 days requires Shopify `read_all_orders` access; this rollout does not broaden app permissions. See [Shopify Order access rules](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order).
