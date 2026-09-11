# Contact email and image attachments implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans to implement the tasks with tests and review. Preserve the existing dirty checkout; do not commit unrelated work.

**Goal:** Replace the legacy Contact submission with configurable email delivery, Vuori-inspired fields, five compressed images totalling at most 10 MB, and CAPTCHA extension points.

**Architecture:** The Nuxt page owns the form and calls a composable/API wrapper. A browser module Worker compresses selected images sequentially. The server validates a bounded JSON request, verifies attachment signatures and optional CAPTCHA, rate-limits submission, then delivers through the existing mail transport with a fixed configured recipient and customer Reply-To.

**Tech Stack:** Nuxt 4, Vue 3, TypeScript, Web Worker JavaScript, createImageBitmap/OffscreenCanvas, native $fetch, Resend HTTP API, Vitest/MSW.

**Spec:** User-approved conversation on 2026-09-11: use email service; fields from Vuori “Have Questions?”; recipient configured at deployment; include worker compression, maximum five images / 10 MB total; reserve human verification; plan then start.

## Global constraints and decisions

- Work in the supplied `shopify-headless` checkout, preserving pre-existing changes. No commits, live messages, vendor configuration or deployment are part of this change.
- Required: name, email, category, subject, message. Optional: phone, orderNumber, images. Keep company honeypot; locale supports en/ja. Category values: order-support, product-advice, returns-shipping, general.
- Decimal size units: 10 MB = 10,000,000 bytes of decoded submitted image data, before email Base64 expansion. Accept JPEG, PNG and WebP only, no SVG/GIF/HEIC. Enforce five files and total on both ends.
- Compression runs sequentially in a module Worker, resizes to maximum 2048 px, re-encodes at descending quality, and targets at most 2,000,000 bytes per image. Source files limited to 20 MB each and 50 MB per selected batch. Worker failure preserves existing attachments and shows a recoverable error; unsupported Worker/canvas browsers can attach originals only within upload limits, with a clear notice.
- No permanent image storage or client-selected recipient. Base64 attachment bytes are submitted as JSON; request stream is bounded to 14,000,000 bytes before parsing. Deployment ingress must allow this body size; larger source images never leave the browser.
- Private config: contactEmail provider/from/to/resendApiKey/httpUrl/httpToken; contactCaptchaProvider defaults to none. Contact can reuse existing account mail provider config when contact-specific credentials are blank, but recipient has no fallback.
- CAPTCHA seam: optional token + provider-neutral verifier; configured without an installed adapter fails closed. No fake verification checkbox or empty placeholder in production.
- Mail sender address fixed; customer email only Reply-To. Escaped HTML plus text, all fields, safe attachment names, bounded timeout, provider receipt, no automatic retry; idempotency uses a stable request ID plus content digest to prevent collisions across changed content.

### Task 1: Contract and server delivery

**Files:** types/contact.ts, utils/contact.ts, server/utils/contact/*.ts, server/api/contact.post.ts, server/utils/account-mail/transport.ts, test/unit/utils/contact.test.ts, test/unit/server/contact*.test.ts, test/unit/server/account-mail.test.ts.

**Interfaces:** ContactFormInput {name,email,phone?,category,subject,message,orderNumber?,company?,locale?,captchaToken?}; ContactAttachment {filename,type,content} (base64); ContactSubmission extends ContactFormInput with requestId and attachments; ContactSubmitResponse {ok:true,message:string}. CONTACT_CATEGORY_OPTIONS, CONTACT_MAX_FILES=5, CONTACT_MAX_ATTACHMENT_BYTES=10000000. validateContactForm returns field-to-error-code map.

- [x] Write failing tests: missing category/free-text subject, CRLF/header injection and overlong fields; six images, 10 MB boundary, spoofed image MIME/base64; mail Reply-To/fixed recipient; no send after validation or CAPTCHA failure; missing configuration and upstream errors.
  ```ts
  expect(validateContactForm({ ...valid, category: '' })).toHaveProperty('category')
  expect(validateContactForm({ ...valid, subject: 'Where is my order?' })).toEqual({})
  // HTTP integration captures real request via MSW and verifies reply_to/attachments/to.
  ```
- [x] Run targeted Vitest, confirm failures correspond to absent behavior.
- [x] Implement field normalization, attachment size/signature guards, bounded streaming body read, same-origin check, process-local rate limits, optional CAPTCHA verifier, safe mail rendering and transport extension.
- [x] Verify targeted tests pass, including existing account-mail callers. Report interfaces and evidence for UI integration.

### Task 2: Browser form, worker and submission

**Files:** app/pages/contact.vue, components/contact/ContactForm.vue, composables/useContactForm.ts, composables/useContactImages.ts, services/api/contact.ts, app/workers/contact-image.worker.js, utils/contact-image.ts, i18n/locales/{en,ja}/content.json, test/unit/pages/about-contact.test.ts, test/unit/composables/contact*.test.ts.

**Interfaces:** Worker receives {id,file,maxBytes}, returns {id,blob} or {id,error}. useContactImages owns selected File[], processing state, errors, removal and disposal; useContactForm owns typed fields, request ID, submission status, error translation, and captcha token reset. Components receive values and emit UI events; do not call APIs.

- [x] Extend the component test for separate category/subject, phone, order number, file input and policy links; observe failure.
- [x] Implement Worker decode/resize/re-encode loop and cleanup, with timeout/termination and no partial batch commits. Test real compression in a local browser with five generated fixtures; cover selection/removal in composable tests.
- [x] Implement composables with total/count validation before committing attachments; disable submission during compression and network activity; preserve input on failed send; reset after success; reuse request ID for unchanged retry.
- [x] Render accessible labels, errors, compression progress and image sizes with English/Japanese strings. Pass attachments as Base64 via the API wrapper with retry disabled. Reserve a scoped captcha slot and token reset signal.
- [x] Run component/composable tests and browser checks, including unsupported worker/error handling and retry.

### Task 3: Configuration, documentation and verification

**Files:** nuxt.config.ts, .env.development.example, .env.production.example, docs/contact-email.md, docs/about-contact-pages.md, README.md.

- [x] Add blank private contact email configuration and provider=none CAPTCHA setting. Explain sender domain verification, Reply-To, worker behavior, body size/proxy limits, process-local rate limit limits, future CAPTCHA registration, and absence of persistent message/image storage.
- [x] Run contact and account mail tests, full pnpm test and pnpm build:dev. Use pnpm typecheck when practical; distinguish pre-existing failures from this change.
- [x] Review all Contact changes for validation bypass, attachment memory/size limits, worker lifecycle, send failure preservation, localization and unrelated edits. Fix material findings and rerun affected checks.
- [x] Report implementation results and deployment values needed. Live send remains untested until recipient/provider are configured and a test message is explicitly authorized.

## Execution record

- Planning complete. Baseline checkout already contains unrelated Shopify checkout/search changes and README/env edits; those will be preserved.

- Implementation complete: mail route and shared transport extension, typed form/composables, real JavaScript compression Worker, English/Japanese UI, private env examples and deployment docs. README and the docs ignore allowlist updated while preserving existing changes.
- Independent review findings resolved and re-reviewed: trusted proxy client-IP configuration prevents a shared proxy rate-limit bucket; failed validation announces an error and focuses the first invalid field. Canonical attachment extensions also match verified MIME types.
- Full suite passed: 182 files / 1031 tests. Typecheck passed. Contact/content locale catalogs passed. Focused backend and frontend ESLint checks passed. Final label nesting follows the project's accessibility rule; both affected page tests and pnpm build:dev passed again after that template-only adjustment.
- Real browser Worker checks passed for five JPEG/PNG/WebP fixtures: 6,173,883 compressed bytes combined, decodable 2048 x 1024 output, responsive main thread, corrupt-file rejection and unsupported-canvas fallback. English/ Japanese form, mobile width and Japanese error focus were checked in Chrome.
- Browser file-input automation could not run because the Chrome extension lacks Allow access to file URLs. Upload state and attachment request bytes are covered by automated tests, and the actual Worker was checked separately; the combined file-picker-to-request browser flow remains a deployment acceptance check.
- Existing full i18n check failure remains outside this change: ja/commerce.json, commerce.search.resultCount interpolation mismatch. Neither commerce catalog was changed. Real inbox delivery and deployed ingress limits remain untested until deployment values are supplied. No live messages, commits or deployment were performed.
