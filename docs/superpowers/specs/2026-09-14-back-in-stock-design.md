# Member back-in-stock reminders

Approved in conversation on 2026-09-14; user explicitly authorized implementation with `begin`.

Only authenticated customers can subscribe to a real, sold-out Shopify variant. No marketing consent mutation. Use the account email, not a client-supplied address. One active subscription per customer/variant; one notification per generation, 90-day expiry, English/Japanese and existing Korean locale compatibility. Login return preserves the selection and requires confirmation. PDP and account list support cancellation.

Shopify private app-owned metaobjects persist subscriptions, immutable delivery attempts, and webhook work. No local subscription database. A single Node process serializes writes for this feature. Initial deployment stays disabled until its Shopify definition/scopes/webhooks and Resend verified sender are configured; a separate send switch allows dry-run integration without delivering mail.

Inventory webhooks are verified, persisted before acknowledgement, coalesced for 30 seconds, then reconciled against live Storefront availability in the subscription market plus tracked online stock. Never interpret backorders as replenishment. Two-hour reconciliation only checks variants with active subscriptions; share queries per variant/market/language. Restore pending events and deliveries at process startup; schedule known due retries, not minute polling. Lifecycle events stop deleted product/customer work. Bounded API paging and safe errors.

Persist immutable message and deterministic delivery ID before first send. Retry with unchanged idempotency key/payload inside a conservative 23-hour ambiguity window (Resend protection lasts 24 hours). After uncertain expiry stop for manual investigation. Accepted messages are not resent if Shopify status write fails. Resend signed webhooks reconcile accepted/delivered/bounced/complained/failed states without regressions from older receipts. No claim of exactly-once physical email delivery. Cancellation suppresses unsubmitted mail; submitted mail cannot be recalled.

Existing uncommitted changes are preserved. No live customer email, Shopify inventory mutation, application release or production deployment is required for local code completion. Document all activation steps and evidence boundaries.
