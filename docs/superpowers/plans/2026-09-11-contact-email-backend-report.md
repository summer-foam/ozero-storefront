# Contact email backend implementation report

## Delivered scope

The Contact endpoint now validates and normalizes the new form contract, accepts up to five JPEG/PNG/WebP attachments with at most 10,000,000 decoded bytes in total, and sends the submission through the existing account-mail transport. It no longer calls the legacy Tarbo leaveword endpoint.

Implemented files:

- `types/contact.ts`: public form, attachment, submission, response, field-error and route-error contracts.
- `utils/contact.ts`: category metadata, shared limits, stable validation codes, honeypot detection and normalization.
- `server/utils/contact/guard.ts`: same-origin request checks, 14,000,000-byte streaming JSON limit, UUID and attachment validation, MIME signature checks, filename normalization, trusted client-IP resolution, process-local rate limiting, and the provider-neutral CAPTCHA seam.
- `server/utils/contact/mail.ts`: private Contact/account-mail config resolution, escaped HTML and plain-text rendering, fixed recipient plus Reply-To, and content-bound idempotency.
- `server/api/contact.post.ts`: explicit H3/Nitro route boundary with sanitized responses and no-store headers.
- `server/utils/account-mail/transport.ts`: optional Reply-To and attachments for Resend/HTTP delivery while keeping existing account callers unchanged.
- Focused unit and HTTP integration coverage in `test/unit/utils/contact.test.ts`, `test/unit/server/contact.test.ts`, `test/unit/server/contact-route.test.ts`, and `test/unit/server/account-mail.test.ts`.

No attachment is written to permanent or temporary storage. No live email was sent.

## Request and response contract

`ContactFormInput` contains `name`, `email`, optional `phone`, `category`, free-text `subject`, `message`, optional `orderNumber`, optional `company`, optional `locale`, and optional `captchaToken`. Required fields are name, email, category, subject and message. Category is one of `order-support`, `product-advice`, `returns-shipping`, or `general`; locale is `en` or `ja`.

`ContactSubmission` adds a UUID `requestId` and required `attachments` array. Each attachment is `{ filename, type, content }`, where content is canonical Base64 and type is `image/jpeg`, `image/png`, or `image/webp`.

Success is:

```json
{ "ok": true, "message": "Thank you for your message." }
```

Failure bodies are sanitized and use this shape:

```json
{
  "error": true,
  "statusCode": 400,
  "statusMessage": "Check the submitted fields and try again.",
  "message": "Check the submitted fields and try again.",
  "data": {
    "code": "invalid",
    "errors": { "category": "required" }
  }
}
```

`data.errors` is present only for field validation failures. Field codes are `required`, `email`, `category`, `tooLong`, `messageShort`, and `invalid`. Route codes are `invalid`, `tooLarge`, `tooManyFiles`, `fileType`, `rateLimited`, `unavailable`, `sendFailed`, `captchaRequired`, and `captchaFailed`.

Field limits are name 100, email 254, phone 40, subject 160, message 5,000 with minimum 20, and order number 64 characters. CAPTCHA tokens are limited to 2,048 characters. Single-line fields reject control characters; message permits normal tabs and line breaks.

## Delivery and security behavior

The server requires JSON, an `Origin` equal to `public.siteUrl`, and rejects cross-site Fetch Metadata. It stops reading the body after 14,000,000 bytes even when Content-Length is absent or understates the stream size. Attachment Base64 is decoded and round-tripped for canonical validation; the decoded bytes must match the declared JPEG, PNG, or WebP signature. Output filenames are reduced to safe leaf names and receive the canonical extension for the verified MIME type.

The recipient comes only from `contactEmail.to`. It never falls back to account mail and cannot be supplied by the client. Blank contact provider, sender, and provider credential values may fall back to `accountEmail`. The customer address is sent only as Reply-To. Plain text and escaped HTML include the request ID, customer fields, category, subject, message, locale, and attachment names.

The provider request has a 10-second timeout, retry disabled, redirect rejection, and requires a provider receipt ID. Its idempotency key is `contact/<requestId>/<digest>`. The digest includes normalized customer-visible fields and exact attachment content; it excludes the CAPTCHA token and honeypot so a refreshed challenge does not alter an unchanged retry.

CAPTCHA defaults to `none`. Any configured provider without an injected verifier fails closed. The verifier seam distinguishes missing tokens, rejected tokens, and verifier unavailability without leaking provider details.

The process-local limiter allows five attempts per resolved client IP per 15 minutes and retains only SHA-256 hashes of addresses. `contactClientIpHeader` is blank by default and then uses the socket peer. A proxy deployment may explicitly select only `x-real-ip` or `cf-connecting-ip`; the ingress must overwrite that header and prevent clients from bypassing the proxy. A configured header that is absent, contains a list, or is not a valid single IP fails closed. This in-memory limit is per process and must be complemented by shared ingress limiting in multi-instance deployments.

## Verification evidence

The initial focused run failed as expected because the new server guard modules and transport fields did not exist and the legacy validation returned prose errors:

```text
pnpm test -- test/unit/utils/contact.test.ts test/unit/server/contact.test.ts test/unit/server/contact-route.test.ts test/unit/server/account-mail.test.ts
Test Files 4 failed (4); Tests 17 failed, 6 passed
```

Focused tests after implementation and review:

```text
pnpm test -- test/unit/utils/contact.test.ts test/unit/server/contact.test.ts test/unit/server/contact-route.test.ts test/unit/server/account-mail.test.ts
Test Files 4 passed (4); Tests 49 passed (49)
```

Static verification completed with `pnpm typecheck` and focused ESLint. The normal sandbox test attempt was blocked by esbuild filesystem access, so Vitest and static commands were rerun with the approved `pnpm` escalation. Nuxt emitted only the repository's existing informational warnings about disabled OG image generation and SPA prerendering.

## Remaining deployment work

Deployment must provide a fixed `contactEmail.to`, a verified sender, and working Resend or HTTPS mail-provider credentials (directly or through the documented account-mail fallback). The ingress must permit a 14,000,000-byte request body. If `contactClientIpHeader` is configured, the edge must overwrite it and prevent direct origin access. CAPTCHA needs a real provider adapter before changing `contactCaptchaProvider` away from `none`.

Live delivery remains untested until provider values are configured and a test message is explicitly authorized.
