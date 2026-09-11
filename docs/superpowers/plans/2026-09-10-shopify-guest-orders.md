# Shopify Guest Order Lookup Implementation Plan

> **For agentic workers:** Execute task-by-task using superpowers:executing-plans, with test-driven-development and verification-before-completion.

**Goal:** Let guests read Shopify orders created within the last 60 days using the order name and checkout email.

**Architecture:** Both existing guest routes render a shared typed form/detail view driven by a page composable. A same-origin POST endpoint checks request limits and a replaceable CAPTCHA verification boundary, searches through the existing private Admin client, verifies exact ownership credentials and age, then maps a minimal read-only response. No Tarbo or mock fallback, customer-account session, or order mutations participate in this flow.

**Tech Stack:** Nuxt 4, Vue 3, Shopify Admin GraphQL 2026-07, H3, Vitest. No additional packages.

**Spec:** User-approved conversation, 2026-09-10: order number + email; CAPTCHA interface only; Shopify exclusively; read-only; recent 60 days. User authorized planning and implementation with “begin”.

## Global Constraints

- Preserve existing uncommitted Shopify migration work; make focused edits in the current workspace.
- Private credentials remain on the server. Browser responses omit email, street address, phone, customer IDs and privileged payment/status links.
- Match the order's checkout email, not the customer's mutable profile email. Normalize whitespace/case and optional leading `#`; retain merchant prefixes/suffixes.
- Apply the 60-day boundary in Shopify search and again to retrieved records, including detail pagination. Missing/mismatch/old records return the same 404.
- CAPTCHA defaults to `none`. Any enabled provider without a registered verifier fails closed. This delivery installs no vendor or widget.
- Complete documentation in `docs/guest-order-lookup.md`, update README, run targeted tests, full `pnpm test`, and `pnpm build:dev`.

## Task 1: Shopify read boundary and adapter

Files: create `types/guest-order.ts`, `services/adapters/shopify-guest-order.adapter.ts`, `server/utils/shopify/guest-order.ts`, `test/unit/server/guest-order.test.ts`.

Interface: `lookupGuestOrder(input: GuestOrderLookupInput, admin: ShopifyAdminClient, now?: number): Promise<GuestOrder>`; `mapShopifyGuestOrder(raw: ShopifyGuestOrder): GuestOrder`.

- [x] Add failing tests for exact name/email matching, inclusive 60-day cutoff, ambiguous matches, changed ownership, safe money/tracking mapping and complete pagination.
- [x] Run `pnpm test test/unit/server/guest-order.test.ts` and confirm missing implementation failure.
- [x] Implement a minimal search followed by an ID detail read, with exact rechecks on every page; cap line pagination and reject incomplete shipments rather than silently truncate.
- [x] Validate all GraphQL documents using Shopify's validator and rerun tests.

Concrete acceptance examples:

```text
Input {orderNumber: ' 1001 ', email: ' Shopper@Example.com '} matches name '#1001' and email 'shopper@example.com'.
It never matches '#10010', a profile-only email, an older order, or two matching records.
At now=2026-09-10T12:00:00Z, createdAt=2026-07-12T12:00:00Z is accepted; one millisecond earlier is rejected.
JPY presentment money remains JPY; unsafe tracking URLs become empty strings; no contact fields are returned.
```

## Task 2: Request guard, CAPTCHA seam and route

Files: create `server/utils/shopify/guest-order-guard.ts`, `server/api/shopify/orders/track.post.ts`, `test/unit/server/guest-order-guard.test.ts`, `test/unit/server/guest-order-route.test.ts`; modify `nuxt.config.ts` and environment examples.

Interfaces: `verifyGuestOrderCaptcha(provider, token, context, verifier?)`; `createGuestOrderRateLimiter()` with independent IP and normalized-email limits. `POST /api/shopify/orders/track` accepts `{orderNumber,email,captchaToken?}` and returns `GuestOrder`.

- [x] Test JSON size/type/origin rejection, per-IP/per-email limits, expiry, disabled CAPTCHA, enabled-but-unconfigured failure, verifier rejection, and private response headers.
- [x] Run the guard and endpoint tests to confirm failures.
- [x] Implement a bounded JSON body reader, hash rate-limit keys, use the socket IP without trusting caller-supplied forwarded headers, and check the CAPTCHA before Shopify reads.
- [x] Cache the existing Admin client by private configuration; translate internal errors to sanitized public status codes.
- [x] Rerun tests. Document per-process limits and trusted ingress requirements for deployment.

## Task 3: Guest pages and routing

Files: create `services/api/guest-order.ts`, `composables/useGuestOrderLookup.ts`, `components/order/GuestOrderLookup.vue`, `components/order/GuestOrderDetail.vue`, `test/unit/composables/useGuestOrderLookup.test.ts`, `test/unit/components/order/GuestOrderLookup.test.ts`; modify both `app/pages/orders/` pages, `config/legacy-commerce.ts`, both legacy middleware files, related route tests, and English/Japanese commerce translations.

Interface: `useGuestOrderLookup()` returns reactive `order`, `pending`, `errorCode`, `lookup(input)` and `clear()`. Components receive typed props and emit lookup/clear events; pages call the composable. The form exposes a scoped CAPTCHA slot with a token setter for a future widget.

- [x] Test latest-request wins, stale results disappear when inputs/routes change, public error mapping, body-only credentials, form validation, read-only detail rendering and shared guest route access.
- [x] Run targeted tests to confirm failures.
- [x] Replace the Tarbo-powered form and retired-order notice. Prefill only the order number, never read or auto-submit a URL email. Strip legacy email query parameters in server and client navigation.
- [x] Remove the blanket guest-route redirect while retaining retired checkout redirects. Update the payment-page test to keep its assertions scoped to payment pages.
- [x] Add route no-store/noindex/no-referrer headers and localized 60-day guidance. Rerun targeted tests.

## Task 4: Documentation and verification

- [x] Rewrite `docs/guest-order-lookup.md` with endpoint, matching rules, limits, CAPTCHA integration steps, permissions and manual acceptance checks; update outdated README guest-order statements and payment-retirement docs.
- [x] Run `pnpm test`, `pnpm build:dev`, and relevant type/i18n checks; investigate new failures and distinguish existing unrelated failures.
- [x] Review actual diffs for privacy, live-only guest data, no order writes, both locale routes and preservation of existing changes.
- [x] Record verified results and any live-shop limitation in the feature document and final response.

No commit, app publication, deployment, or live order creation is part of this task.

## Execution result

Local implementation and verification completed. Final full test run: 171 files / 909 tests passed; typecheck, build and built-server smoke checks passed. Shopify GraphQL schema validation passed. Live query returned ACCESS_DENIED: installed token grants only write_customers, without read_orders. Store-side reauthorization and successful real-order acceptance remain outstanding. Existing global i18n search plural-placeholder mismatch is recorded in the feature document. No commit, publication, deployment or live order mutation was performed.
