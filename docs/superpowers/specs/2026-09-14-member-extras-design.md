# Member history and reviews

Approved in conversation on 2026-09-14; implementation authorized by `begin`.

- Build browsing history and personal reviews in the existing Nuxt Shopify account center. Coupons are excluded.
- Preserve the current worktree's uncommitted work. No publishing, real review submission, or customer test writes are part of verification.
- History: authenticated customers only, cross-device, newest 50 distinct Shopify products, latest visit first, remove one and clear all. Store product IDs and server timestamps in private app-owned customer JSON `browsing_history`, with compare-digest conflict retries. Resolve products in the current storefront market; missing products remain removable. Tracking must not block PDP or break purchases. Do not import anonymous browsing into an account.
- Reviews: list only the authenticated customer's Judge.me reviews, including published/unpublished/unknown status. Resolve identity on the server from current Customer Account data; never accept an email/customer ID from the browser. Submission requires a non-cancelled paid or partially refunded owned order and a purchased line with a Shopify product ID. Rating 1–5, title up to 120 characters, body 1–5000 characters. No attachments, edit/delete, or invented verified-buyer status. Avoid automatic retries for writes; report ambiguous upstream outcomes honestly and prevent duplicate concurrent submissions.
- All member endpoints require a bound session; mutations require same-origin checks. Responses are private/no-store and strip upstream credentials/errors. Use existing types/adapters/service/composable/component boundaries.
- Add English/Japanese/Korean messages, accessible responsive account UI, noindex metadata, loading/error/empty states. Final validation includes focused behavior tests, full unit suite and development build.

Official API references: https://shopify.dev/docs/api/admin-graphql/latest/mutations/metafieldsSet ; https://judge.me/help/en/articles/8409180-using-judge-me-api
