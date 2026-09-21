# 17TRACK → Shopify shipment synchronization

## Goal and scope

Register Shopify fulfillment tracking numbers automatically and reflect authoritative 17TRACK shipment milestones in Shopify. Preserve the existing authorized guest/customer tracking UI. The user requested a detailed plan followed by execution on 2026-09-21. Work stays in the current workspace and preserves pre-existing documentation changes.

## Architecture

Nuxt receives two independent signed webhook streams: Shopify fulfillment create/update events and 17TRACK tracking signals. A durable encrypted file store beneath the existing persistent `.data` volume records fulfillment jobs and unmatched tracking signals. A single Node worker drains jobs and periodically discovers recently updated Shopify orders. Webhooks acknowledge only after durable enqueue; remote APIs run outside the HTTP request.

17TRACK callbacks are wake-up signals, not trusted order mappings or direct state writes. The worker re-reads Shopify and `gettrackinfo`, registers only explicitly missing numbers, and projects supported timestamped milestones. This eliminates replay/out-of-order callback regressions and avoids retaining raw address-bearing callback bodies. The key is number plus official carrier; a webhook tag never authorizes a Shopify write.

## Boundaries and defaults

- Disabled by default; explicitly confirm single-process operation, configure a persistent directory and a separate encryption secret of at least 32 characters.
- A fulfillment-ID allowlist supports safe test rollout. Without an allowlist, an explicit UTC discovery start is mandatory; no implicit historical import.
- Existing Shopify Admin client and 17TRACK transport are reused. Share per-process 17TRACK rate limiting with storefront reads.
- Store minimal records encrypted with AES-256-GCM and atomic fsync/rename. One process owns processing and storage mutation locks. Never log keys, addresses, raw bodies or identifiers.
- Register from authoritative Shopify tracking records; re-read before writes, exclude cancelled orders/fulfillments, and reject incomplete tracking lists.
- Multi-number fulfillments become delivered only when all distinct current numbers have delivered observations. Use conservative common progress; unknown parcels prevent aggregation.
- Only emit events with real carrier timestamps. Do not interpret NotFound, Expired, TRACKING_STOPPED or unknown states as delivered.
- Persist an outgoing event intent before mutation. Reconcile uncertain writes by searching Shopify event history for the deterministic event marker before retrying. Check GraphQL userErrors. Never blindly retry an ambiguous accepted mutation.
- Periodic provider refresh and overlapping Shopify discovery repair missed callbacks. Bounded work per tick and backoff handle outages. Unmatched signals expire; terminal job retention is bounded.
- No new outbound email service. Shopify's own downstream automation may react to fulfillment events; rollout must use designated test fulfillments first.

## Delivery and verification

Implement code, tests, private example configuration, Shopify subscription/scope declarations, deployment path support and operator documentation. Validate protocol security, persistence across restart, wrong-carrier isolation, partial registration, duplicate/out-of-order input, cancellation/replacement, multi-parcel aggregation, uncertain writes and retry recovery. Run focused tests, full unit suite, typecheck, changed-file lint, deployment tests and build:dev. Remote activation and live order mutation require a known test fulfillment; do not infer one from an arbitrary recent order.
