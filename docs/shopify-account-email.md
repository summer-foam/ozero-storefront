# Customer email changes

> 2026-09-21 收敛说明：本篇保留历史实现和回滚资料。新版本账户换绑改用 Shopify 原生 Profile，Contact 目标改用 Resend；上线与验收状态以 [邮件职责与收敛记录](email-services.md) 为准。Plunk 未完成替代验收前继续保留；Mailu 共用的 SES/DNS 不得随 Plunk 清理。

The Nuxt account verifies both the current and proposed mailboxes before changing the **existing Shopify Customer ID**. It never creates/merges customers or rewrites historical order contact addresses. Shopify Admin `read_customers` and `write_customers` access, including protected customer email access, is required. The GraphQL documents in `server/utils/account-email/customer.ts` were validated against the Shopify schema on 2026-09-10.

## Private configuration

Set these only on the server. The runtime object is `accountEmail`; no value belongs under `runtimeConfig.public`.

| Environment variable | Meaning |
| --- | --- |
| `NUXT_ACCOUNT_EMAIL_PROVIDER` | `plunk`, `resend` (compatibility default), `http`, or reserved `smtp` |
| `NUXT_ACCOUNT_EMAIL_FROM` | Verified sender, e.g. `OZERO <account@example.com>` |
| `NUXT_ACCOUNT_EMAIL_RESEND_API_KEY` | Resend sending API key |
| `NUXT_ACCOUNT_EMAIL_PLUNK_API_URL` | Plunk HTTPS base URL, e.g. `https://mail-api.ozero.cc` |
| `NUXT_ACCOUNT_EMAIL_PLUNK_API_KEY` | Server-only Plunk project secret key (`sk_*`) |
| `NUXT_ACCOUNT_EMAIL_HTTP_URL` | Private-configured HTTPS mail endpoint for `http` |
| `NUXT_ACCOUNT_EMAIL_HTTP_TOKEN` | Bearer credential for that endpoint |
| `NUXT_ACCOUNT_EMAIL_STORAGE_DIR` | Durable directory, defaults to `./.data/account-email` (falls back to `<customerSessionDir>/account-email` if explicitly empty) |
| `NUXT_CUSTOMER_SESSION_SECRET` | Existing secret of at least 32 characters; also derives the email encryption/HMAC keys |
| `NUXT_ACCOUNT_EMAIL_SMTP_HOST`, `..._PORT`, `..._SECURE`, `..._USER`, `..._PASSWORD` | Reserved SMTP adapter configuration |

Resend calls `POST https://api.resend.com/emails` using the [official send contract](https://resend.com/docs/api-reference/emails/send-email). Verify the sending domain and configure its DNS before acceptance testing. Fetches use a 10-second timeout, no retry, and no redirect. No automatic provider failover occurs after an ambiguous delivery response.

Plunk calls `<base>/v1/send` with a structured sender, one recipient, HTML `body`, optional `reply` and Plunk attachment fields. The base URL must be HTTPS without credentials, query or fragment; the API key must begin with `sk_`. Success requires `success=true` and a non-empty first email ID. Requests preserve the existing idempotency key and intentionally omit `subscribed`, so account security mail never modifies marketing consent. The live infrastructure and sandbox limitations are documented in [Plunk + SES 运维](plunk-ses-deployment.md).

Email-change runtime rejects the `resend.dev` test sender with a safe 503 before creating a challenge or sending either code. Resend restricts that sender to the Resend account mailbox, so it cannot support verification of two distinct customer mailboxes. This guard does not independently prove other domains are verified; configure and verify the actual sending domain in Resend. The standalone mail transport still supports an explicitly authorized single-mail delivery smoke test. See [Resend test-domain restrictions](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain).

## Self-hosted HTTP / SMTP

The HTTP adapter sends the same envelope as Resend:

```json
{"from":"OZERO <account@example.com>","to":["customer@example.com"],"subject":"...","text":"...","html":"..."}
```

Headers are `Authorization: Bearer <token>` and `Idempotency-Key: email-change/<request>/<old|new|notice-old|notice-new>`. Respond with HTTP 2xx JSON `{"id":"stable-delivery-receipt"}` only after durably accepting delivery. Enforce the idempotency key in the service; do not log message bodies or authorization headers. The endpoint must use HTTPS and must not redirect.

SMTP is an **explicit extension point**, not a bundled SMTP client. `createAccountMailTransport(config, fetcher, smtpFactory)` accepts a `SmtpTransportFactory`; it returns an `AccountMailTransport` implementing `send(message): Promise<void>`. To enable native SMTP, install the chosen SMTP library and wire a factory in `server/utils/account-email/runtime.ts`, using the private SMTP settings, authenticated TLS, bounded timeouts, and sanitized errors. Selecting `smtp` without that implementation fails closed with 503. A self-hosted HTTP bridge to SMTP works immediately with the supported `http` adapter.

## Protocol and persistence

Both endpoints require a verified Shopify customer session, exact same-origin `Origin`, and `X-Ozero-Session` matching the server session key. They return private/no-store responses and safe errors.

1. `POST /api/shopify/account/email/start` with `{newEmail,locale}` (`en` or `ja`) returns `{requestId,expiresAt,resendAt}`. The current email is re-read using the authenticated customer ID. A stale session email cannot choose the old mailbox.
2. Independent six-digit codes are delivered to the two mailboxes. Codes expire after ten minutes; five attempts maximum. Each customer has a 60-second resend interval and five start attempts per hour, including delivery failures and target-email changes. A successful resend replaces the previous challenge.
3. `POST /api/shopify/account/email/verify` with `{requestId,oldCode,newCode}` verifies both codes, re-reads the current address, journals an `updating` state, and calls [Shopify `customerUpdate`](https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/customerUpdate) with only the same customer ID and new email.
4. Confirmed success returns `{ok:true,requiresLogin:true}`, clears the cookie, and revokes every local session issued before completion. The OAuth transaction start timestamp must carry into the session so an older callback cannot bypass revocation. This revokes OZERO sessions; it does not claim to revoke Shopify's own hosted-session cookies.

Records and revocation markers use AES-256-GCM encryption, hashed customer filenames, synced temporary writes and atomic rename. OTP values are stored only as HMAC hashes bound to the request, customer, session hash, target email, and mailbox role. They are never returned to the browser, logged, or written to Shopify. Files must reside on durable storage with restricted filesystem permissions and encrypted backups. Preserve the secret with the data; corruption and key mismatch fail closed. Records are one challenge per customer plus a revocation marker; unresolved records must not be manually deleted to clear a retry.

The implementation supports **one Node worker per storage directory**, matching the existing session model. A multi-worker deployment requires a transactional shared store and distributed locks before enabling this feature.

## Unknown outcomes and recovery

On a lost mutation response, the service reads the same customer's current email. A matching target confirms success. Any other result remains `uncertain`; retries of the same verification re-read Shopify and **never repeat the mutation**, even after code expiry or process restart. Starting a new change is blocked until the old result is confirmed. An unresolved mismatch requires operator investigation of the saved transaction and Shopify state; there is no unsafe reset endpoint.

A `confirmedAt` timestamp in the durable journal also invalidates old sessions if the process stops before writing the standalone marker. Session validation also reconciles an `updating`/`uncertain` journal by reading Shopify, covering a crash after the upstream write but before any local confirmation. A failed reconciliation read fails the account request closed. Final notifications go to both mailboxes after revocation. A notification failure is recorded separately and never rolls back the successful change. A crash after completion can leave notification status pending; do not resend verification codes or customer updates to repair a notice.

## Verification and deployment acceptance

Local Vitest fixtures cover dual-mailbox verification, binding, expiry, attempts, cooldown/hourly limits, restart persistence, concurrency, replay, delivery failure, unknown outcomes, encrypted files, revocation epochs, provider contracts, and route boundaries. They perform no live delivery or Shopify writes.

Before release, configure durable storage and mail delivery, authorize the Shopify app, then use an explicitly approved test customer to verify real email delivery, both codes, unchanged Customer ID/orders/wishlist, old-session rejection across tabs, and a fresh login using the new address. Confirm delivery failures and operational reconciliation with a test environment before enabling production changes.
