# Member review backend implementation report

Implemented the backend portion of Task 1 from `2026-09-14-member-extras.md`. No live customer, Shopify, or Judge.me writes were used during verification.

## Frontend contract

Every endpoint requires the current `X-Ozero-Session` binding. Responses use the existing private response policy (`Cache-Control: private, no-store`, `Vary: Cookie`, `Referrer-Policy: no-referrer`). The POST endpoint also requires the configured same-origin `Origin` header and an `application/json` body no larger than 32 KiB.

### `GET /api/shopify/account/reviews?page=1`

Returns `CustomerReviewPage`:

```ts
{
  reviews: Array<{
    id: string
    productId: string
    productTitle: string
    productHandle: string
    rating: 1 | 2 | 3 | 4 | 5
    title: string
    body: string
    createdAt: string
    status: 'published' | 'unpublished' | 'unknown'
  }>
  pageInfo: { page: number; perPage: 20; hasNextPage: boolean }
}
```

The server resolves the current Customer Account email, verifies that the returned Shopify customer ID matches the session, and passes that email to Judge.me's `reviewer_email` filter. As a second isolation check, it drops every returned record whose nested reviewer email is absent or does not match the current address case-insensitively. Reviewer identity from Judge.me is never returned. `hasNextPage` is true when Judge.me returns a full 20-record wire page because the documented response has no reliable next cursor.

### `GET /api/shopify/account/reviews/eligible?orderId=<encoded Shopify order GID>`

Returns `CustomerReviewEligibility`:

```ts
{
  orderId: string
  orderNumber: string
  products: Array<{
    lineItemId: string
    productId: string
    title: string
    variantTitle: string
    image: string
  }>
}
```

The UI can obtain order choices from the existing account orders endpoint and request product choices for one selected order. The existing `readCustomerOrder(accessToken, customerId, orderId)` performs ownership verification and loads all paginated lines. Eligibility requires `cancelledAt === null`, `paymentStatus` equal to `PAID` or `PARTIALLY_REFUNDED`, and a valid Shopify Product GID on the selected purchased line. Lines with a local accepted, pending, or uncertain submission claim are omitted so the form is not offered for a purchase the server will refuse to send again.

### `POST /api/shopify/account/reviews`

Accepts only:

```ts
{
  orderId: string
  lineItemId: string
  rating: 1 | 2 | 3 | 4 | 5
  title: string // trimmed, at most 120 characters
  body: string // trimmed, 1-5000 characters
  requestId: string // 16-128 URL-safe characters
}
```

Email, customer ID, reviewer name, product ID, media, verified state, and extra keys are rejected. After reloading and validating the owned order and line, the server resolves email and display name from the current Customer Account profile.

The response is `CustomerReviewSubmissionResult`:

```ts
{ requestId: string; outcome: 'accepted' | 'unknown' }
```

- HTTP 200 with `accepted` means Judge.me returned its documented HTTP 200 response.
- HTTP 202 with `unknown` means Judge.me returned a 5xx response, the transport failed, or the server could not durably record a confirmed response. Reusing the same request ID and payload returns `unknown` without sending another review. Once the outbound create begins, a storage update failure also returns this 202 result; it cannot surface a 502/503 that a client could mistake for a safe fresh attempt.
- Confirmed Judge.me 4xx rejections return a sanitized HTTP 422 error and release the reservation because the upstream request is known not to have succeeded.
- A changed payload under an existing request ID, an ineligible order/line, or another request for a purchased line already accepted/pending/uncertain returns HTTP 422. HTTP 409 remains reserved for the existing stale account-session binding response.

## Judge.me evidence and mapping

Judge.me's [API guide](https://judge.me/help/en/articles/8409180-using-judge-me-api) documents `GET https://api.judge.me/api/v1/reviews`, private authentication, `reviewer_email`, `page`, and `per_page`; it also documents the create fields and states that API-created reviews cannot be marked verified or deleted. The [REST API reference](https://judge.me/api/docs) recommends `X-Api-Token` for private API keys, identifies `product_external_id`, `product_title`, `product_handle`, `curated`, `hidden`, and timestamps in list responses, and warns that review text is raw and may be unpublished or unsafe to render as HTML. It documents HTTP 200 for create but does not provide a response object that can be used as stronger confirmation.

The adapter strips markup and maps only explicit upstream signals:

- `published`: `published === true` or `curated === 'ok'`
- `unpublished`: `published === false`, `curated === 'spam'`, or `hidden === true`
- `unknown`: no explicit signal, or contradictory published/unpublished signals

`verified` is intentionally ignored. Purchase eligibility in this storefront does not claim or request Judge.me verified-buyer status.

Judge.me ownership is email-based. Reviews created under an older customer email will not appear after the Shopify account email changes unless Judge.me also associates them with the new address; the backend deliberately fails closed instead of showing a record whose current reviewer identity cannot be confirmed.

## Idempotency and privacy

Before the Judge.me write, the service atomically claims one encrypted file for the authenticated customer, order, and purchased line. The file name, request ID, and normalized payload are represented by keyed HMAC digests; record contents are encrypted with AES-256-GCM using a key derived from the existing customer session secret. The store lives under `<customerSessionDir>/account-reviews`, uses restrictive file modes, and survives Node process restarts.

An accepted or uncertain claim remains reserved so concurrent requests and restarts cannot send the same line again. A process failure after the claim but before confirmation leaves `pending`, which is deliberately reported as `unknown`. This is conservative: an operational repair may be needed to clear a permanently uncertain line after checking Judge.me. It avoids claiming success and avoids a duplicate write when the upstream outcome cannot be established.

## Verification

- Focused Vitest run: 4 files, 22 tests passed.
- Focused ESLint run: passed using the installed ESLint entry point. The checkout currently lacks the normal `node_modules/.bin/eslint` shim, so `pnpm exec eslint` could not start.
- `git diff --check` for the owned files: passed.
- Nuxt typecheck found and prompted correction of the review route query-value narrowing. Its final remaining failures were in pre-existing `SizeChart.vue` and `useMerchantRequests.ts`; no account-review type error remained in that output.

The focused tests cover private list filtering and pagination, current-profile email ownership, publication status mapping, unsafe markup removal, order/payment/line eligibility, strict input validation, concurrent and restart duplicate suppression, encrypted-at-rest values, confirmed rejection sanitization, uncertain upstream outcomes, request size/content type, origin checks, and bound sessions.
