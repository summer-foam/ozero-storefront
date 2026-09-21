# Contact form email delivery

The `/contact` and `/ja/contact` forms send enquiries to a deployment-configured support mailbox. The legacy Tarbo `/home/leaveword` dependency has been removed. There is no Shopify customer/order mutation or marketing subscription; an order number is included as customer-supplied context, not proof of order ownership.

## Form and delivery flow

The form follows the field structure of [Vuori's Have Questions section](https://help.vuoriclothing.com/#orderStatusForm), with OZERO's own categories and styling.

| Field | Rule |
| --- | --- |
| Name | Required, 100 characters maximum |
| Email | Required, one valid address, 254 characters maximum |
| Phone | Optional, 40 characters maximum |
| Category | Required: order support, product advice, returns/shipping, general |
| Subject | Required free text, 160 characters maximum |
| Message | Required, 20–5,000 characters |
| Product photos | Optional JPEG, PNG, WebP; five images maximum; 10,000,000 bytes combined after compression |
| Order number | Optional, 64 characters maximum |

One-line fields reject control characters. The hidden company field is a honeypot. The page includes localized errors, an announced validation summary and first-invalid-field focus, disabled controls during compression/sending, attachment removal, and privacy/terms links.

```text
Contact page → useContactForm / useContactImages → sendContactMessage
           → POST /api/contact → bounded validation → CAPTCHA seam → mail transport
```

The server sends a plain-text and HTML email containing the submitted fields and images. The configured address is the sole recipient; the sender is the configured verified domain address. The customer's address is `Reply-To`, so support can reply in its normal email client. Dynamic HTML is escaped, and image filenames are sanitized with an extension matching their verified type.

Contact uses the existing private mail transport with explicit Resend configuration. The transport retains Plunk and private HTTPS bridge adapters for rollback. Account email changes now use Shopify’s native profile and do not send custom verification mail. Provider calls have a 10-second timeout and no automatic retry/failover. Success requires a nonempty provider receipt; this means the provider accepted the message, not that inbox delivery is guaranteed. Contact does not persist messages or images locally. Mail providers and the recipient mailbox have their own retention.

## Environment configuration

Configure these only on the server. Example files select Resend and the verified sender; recipient and credentials remain blank.

| Variable | Purpose |
| --- | --- |
| `NUXT_CONTACT_EMAIL_TO` | Required single support mailbox; no fallback |
| `NUXT_CONTACT_EMAIL_PROVIDER` | `plunk`, `resend` or `http`; blank reuses account-mail provider |
| `NUXT_CONTACT_EMAIL_FROM` | Verified sender, such as `OZERO <support@mail.example.com>`; blank reuses account-mail sender |
| `NUXT_CONTACT_EMAIL_RESEND_API_KEY` | Private sending key; blank reuses account-mail key |
| `NUXT_CONTACT_EMAIL_PLUNK_API_URL` | Plunk HTTPS base URL; blank reuses account-mail URL |
| `NUXT_CONTACT_EMAIL_PLUNK_API_KEY` | Private Plunk `sk_*`; blank reuses account-mail key |
| `NUXT_CONTACT_EMAIL_HTTP_URL` | Private HTTPS bridge URL, for provider `http`; blank reuses account-mail URL |
| `NUXT_CONTACT_EMAIL_HTTP_TOKEN` | Bridge Bearer token; blank reuses account-mail token |
| `NUXT_CONTACT_CAPTCHA_PROVIDER` | Default `none`; other values require a real verifier and frontend widget |
| `NUXT_SECURITY_TRUSTED_CLIENT_IP_HEADER` | Shared trusted client-IP header for guarded public mutations: `cf-connecting-ip`, `x-real-ip`, or empty for a direct Node connection |
| `NUXT_PUBLIC_SITE_URL` | Must match the public origin of the form; used for cross-origin request rejection |

Use explicit Contact settings for the consolidated configuration:

```dotenv
NUXT_CONTACT_EMAIL_PROVIDER=resend
NUXT_CONTACT_EMAIL_FROM="OZERO <notify@updates.ozero.com>"
NUXT_CONTACT_EMAIL_TO=<existing support mailbox>
NUXT_CONTACT_EMAIL_RESEND_API_KEY=<private sending key>
```

Keep the current production recipient when migrating. Blank fields still support the legacy account-mail fallback for rollback, but new deployments should not depend on it. Resend sends attachments and Reply-To using the existing tested contract. See [email service ownership and rollout status](email-services.md).

An HTTP bridge receives the existing mail envelope with optional `reply_to` and `attachments: [{ filename, content, content_type }]`; attachment content is Base64. It must durably accept delivery, return `{ "id": "receipt" }`, and enforce `Idempotency-Key`. Do not log authorization or message contents. Native SMTP remains an extension point, not a bundled Contact transport.

## Image compression and upload limits

`app/workers/contact-image.worker.js` is bundled as a separate Vite Worker asset. The browser decodes, resizes and encodes one image at a time using `createImageBitmap` and `OffscreenCanvas`, keeping compression off the UI thread. The longest side is reduced to at most 2048 pixels, with JPEG quality/size reduction until output fits within 2,000,000 bytes. Re-encoding discards source metadata and flattens transparent regions onto white. Very small originals may produce slightly larger JPEGs.

- Original input: maximum 20,000,000 bytes each and 50,000,000 bytes per selection; JPEG, PNG and WebP only. Decoded images above 50 megapixels are rejected.
- Submitted output: maximum five files, **10 MB = 10,000,000 decoded bytes total**, independently enforced by client and server. This limit excludes Base64 expansion.
- A batch is added only after all images prepare successfully. A failed batch leaves existing attachments intact. Users can remove attachments or submit without photos.
- Workers are terminated on success, error, a 30-second timeout, or scope disposal. Image bitmaps are closed after use.
- Browsers without Worker/canvas support can attach originals within the same submitted limit, with a visible notice. Worker startup/runtime errors show a retryable preparation error; they do not silently upload originals.
- Server checks canonical Base64, count, total decoded size and image signatures. It never trusts the extension or browser MIME alone and never fetches a caller-supplied attachment URL.

The browser submits JSON to avoid server-side file persistence. Its request body is bounded to **14,000,000 bytes while streaming**, including when Content-Length is absent. The 10 MB attachments become approximately 13.34 MB of Base64 before field overhead. Reverse proxies/CDNs/serverless hosts must permit this body size and sufficient request time; a platform with a lower hard body limit cannot host this route unchanged. On such platforms, use a suitable Node route host or a separately designed direct-upload flow. Do not raise the form limit to work around ingress limits.

## Abuse protection and proxy deployment

The server enforces JSON, exact configured Origin, fetch-site checks, the honeypot, and five attempts per client IP per 15 minutes. The limiter is bounded, process-local, and includes unsuccessful attempts. It resets on restart; multiple Node processes require an ingress/shared rate limit for consistent enforcement.

Direct Node connections use the socket IP. **Behind a reverse proxy, configure `NUXT_SECURITY_TRUSTED_CLIENT_IP_HEADER`** to the single-IP header that your trusted ingress owns (only `x-real-ip` or `cf-connecting-ip` are accepted). This shared setting covers Contact and the other guarded public mutation routes. Otherwise all visitors share the proxy socket's allowance. The ingress must overwrite incoming copies of the selected header and restrict direct access to the origin so callers cannot bypass that overwrite. Never trust arbitrary client-provided forwarding headers. Invalid or absent values in a configured trusted header fail closed instead of falling back to a shared bucket. IP values are validated and normalized, including IPv4-mapped IPv6.

Use an ingress body-size limit, connection/request timeouts and shared abuse limits appropriate to the deployment. The private mailbox and credentials must never appear in `runtimeConfig.public`.

## Human verification extension point

`none` is the only ready-to-use CAPTCHA setting. It leaves the widget absent. Choosing a different provider without completing both integration points returns 503 and does not send mail.

1. Render the provider widget in `ContactForm`'s scoped `captcha` slot from `app/pages/contact.vue`. The slot supplies `setToken`, `resetKey`, and `pending`.
2. Wire a private `ContactCaptchaVerifier` into the route's `verifyContactCaptcha` call. Verify the provider result, expected hostname/action, expiry and replay protection before returning `true`.
3. The composable sends `captchaToken` and clears it/increments the reset key after every submission attempt. Secrets stay server-side. A vendor integration needs its own acceptance tests before enabling the provider setting.

There is no placeholder checkbox suggesting verification has occurred.

## Retry and error behavior

Frontend validation blocks invalid submission. Failed provider/configuration requests preserve the text and attachments. A manual retry of unchanged content reuses its UUID; the server combines that UUID with a digest of stable fields and attachment bytes for provider idempotency. CAPTCHA tokens and the honeypot are excluded from this digest. Editing content starts a new request. IDs do not persist across navigation/reload; this is not a durable outbox.

All API responses are private/no-store. Errors expose localized-compatible codes and safe field errors, not provider messages, credentials, or attachment data. The recipient cannot be selected by the caller. No customer auto-reply is sent.

## Verification and deployment acceptance

Automated coverage includes validation, image type/size/count boundaries, bounded streaming input, proxy/IP handling, CAPTCHA rejection, fixed recipient/Reply-To, escaped content, attachment serialization, provider receipts/failures and account-mail regression tests. UI tests cover form fields, accessibility, selection/removal, atomic batches, cleanup, failed-send preservation and idempotent retry.

Run `node scripts/contact-worker-check.mjs`, then open `http://127.0.0.1:3081/` in a browser for a real Worker check with generated local images. It sends no mail and calls no Contact API. The check covers five JPG/PNG/WebP fixtures, decodable 2048-pixel output, total bytes, a responsive main-thread timer, corruption and unsupported-canvas behavior.

Before deployment acceptance, configure the recipient/sender/provider, verify the sending domain, configure the trusted proxy header and body limit, then explicitly authorize a test message. Confirm the support mailbox receives all five images and replying targets the customer address. Provider inbox delivery and the deployed ingress cannot be proven by local fixtures.

### Local verification record (2026-09-11)

- `pnpm test`: 182 test files and 1031 tests passed. `pnpm typecheck` passed. Focused Contact/account-mail ESLint checks passed. After the final label-nesting adjustment, both affected page tests and `pnpm build:dev` passed again.
- The real browser Worker check passed with five mixed JPEG/PNG/WebP fixtures totalling 6,173,883 output bytes; corrupt input and unsupported canvas cases also passed.
- English/Japanese Contact rendering, mobile overflow and Japanese error announcement/focus were checked. Browser file-picker automation was blocked by the extension's file-URL permission; the complete picker-to-request flow remains unverified in the browser. Selection, removal and serialized attachment bytes are covered by automated tests.
- Contact/content locale catalogs pass. The repository-wide `pnpm i18n:check` still reports an existing `ja/commerce.json` interpolation mismatch at `commerce.search.resultCount`, outside the Contact change.
- Live provider/inbox delivery and deployed proxy request limits remain pending deployment acceptance; no real email was sent.
