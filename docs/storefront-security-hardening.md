# Storefront Security Hardening

This document is the source-of-truth overview for the security controls implemented around the OZERO Nuxt storefront. It describes application behavior; live Cloudflare, DigitalOcean, OpenResty, Shopify, DNS, and secret changes remain operator actions documented in the linked runbooks.

## Architecture and trust boundaries

Implementation status: these layers describe the current Nuxt controls and the required production ingress configuration; this document does not claim that any live Cloudflare, firewall, OpenResty, Shopify, DNS, or secret change has already been applied.

```text
Browser
  -> Cloudflare proxy, managed WAF, DDoS controls, path rate limits
  -> DigitalOcean firewall (Cloudflare-only TCP 80/443; restricted administration)
  -> OpenResty (AOP client-certificate check and trusted real-IP normalization)
  -> Nuxt public-mutation guard
  -> optional Turnstile Siteverify for the selected action
  -> Shopify or the contact mail provider
```

No single layer replaces another:

- Cloudflare absorbs network and application floods, but Nuxt remains authoritative for exact origin, JSON/body shape, business-key limits, and Turnstile action/hostname verification.
- `CF-Connecting-IP` becomes trusted only after the origin accepts Cloudflare traffic exclusively and OpenResty derives the value from a Cloudflare peer. `X-Forwarded-For` is never trusted.
- Shopify owns hosted checkout, payment-card handling, and its checkout protections. Nuxt still protects `POST /api/shopify/checkout`, which creates/prepares the storefront checkout session and binds it to the cart and current customer session. There is deliberately no Turnstile challenge on checkout.
- Secrets, complete emails/order numbers, authorization headers, cookies, and Turnstile tokens must not enter source control, telemetry, or routine logs.

Operational procedures are in [Cloudflare, Turnstile, WAF, and origin](cloudflare-turnstile-waf-runbook.md), [domain cutover](domain-cutover-runbook.md), and [DigitalOcean deployment](digitalocean-deployment.md).

## Protection matrix

All guarded mutation routes require the exact configured `Origin`, reject `Sec-Fetch-Site: cross-site`, require `application/json`, stream-count the actual request bytes, and return `Retry-After` on application 429 responses. Limits are process-local defense in depth; Cloudflare path limits are still required.

| Surface | Exact route | Body maximum | Application limits | Turnstile |
|---|---|---:|---|---|
| Contact | `POST /api/contact` | 14,000,000 bytes | 5/IP/15 min; one concurrent body read/IP | Managed, action `contact` |
| Guest order lookup | `POST /api/shopify/orders/track` | 4,096 bytes | 10/IP/15 min; 120/global/min; 5/email/15 min | Managed, action `guest_order_lookup` |
| Newsletter | `POST /api/shopify/newsletter` | 2,048 bytes | 20/IP/15 min; 10/email/15 min | Invisible, action `newsletter` |
| Login/register start | `POST /api/shopify/auth/login` | 4,096 bytes | 30/IP/15 min; 10/email/15 min | Invisible, action `login` |
| Cart create | `POST /api/shopify/cart` | 262,144 bytes | 20/IP/15 min | None |
| Cart read | `POST /api/shopify/cart` | 262,144 bytes | 120/IP/min; 240/cart/15 min | None |
| Cart write | `POST /api/shopify/cart` | 262,144 bytes | 60/IP/min; 60/cart/15 min | None |
| Shipping quote | `POST /api/shopify/shipping` | 65,536 bytes | 20/IP/15 min; 12/cart/15 min | None |
| Hosted-checkout preparation | `POST /api/shopify/checkout` | 8,192 bytes | 20/IP/15 min; 8/cart/15 min; 8/session/15 min | None |

Authenticated account mutations, merchant routes, OAuth callbacks, and signed webhooks retain their own authentication/signature controls and must not receive Turnstile. Limiter identifiers are HMAC-SHA-256 digests; a full limiter fails closed. The current limiter is per Node process, so do not scale to multiple workers without adding a reviewed shared limiter or compensating edge controls.

## Turnstile contract

Two production widgets are required because widget mode is configured per widget:

| Widget label | Mode | Actions | Temporary widget hostname allowance |
|---|---|---|---|
| `ozero-sensitive-managed` | Managed | `contact`, `guest_order_lookup` | `ozero.cc`, `ozero.com` |
| `ozero-low-friction-invisible` | Invisible | `newsletter`, `login` | `ozero.cc`, `ozero.com` |

Each deployed Nuxt instance validates only its own exact host through `NUXT_TURNSTILE_HOSTNAMES`. A production deployment must not include localhost, loopback addresses, wildcard names, `www`, or mail hosts. Cloudflare's published test keys are restricted to local automated tests and must never enter production environment files or deployments.

The server calls Cloudflare Siteverify with a 10-second timeout. It accepts tokens no larger than 2,048 UTF-8 bytes and requires `success === true`, the exact action above, and an exact allowed hostname. Missing/expired/replayed tokens or action/hostname mismatch return a sanitized 403. Missing configuration, provider/network failure, non-2xx, or malformed provider data fail closed as a retryable 503. Turnstile tokens are single-use, so the client resets its own widget after every request. See Cloudflare's [server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) and [testing keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/).

Provider flags default to `none`. Enabling `turnstile` for a surface without the matching sitekey, secret, and hostname is an intentional fail-closed configuration error.

## Environment catalog

Values shown as `<...>` are operator placeholders, not repository defaults or secrets.

| Variable | Visibility | Required behavior |
|---|---|---|
| `NUXT_PUBLIC_SITE_URL` | Public/build/runtime | Exact origin. Production allows only `https://ozero.cc` or `https://ozero.com`; no slash, path, query, or `www`. |
| `NUXT_SECURITY_RATE_LIMIT_KEY` | Server only | Strong stable HMAC key for guarded mutation identifiers. Required in deployed environments; changing it resets in-process buckets. |
| `NUXT_SECURITY_TRUSTED_CLIENT_IP_HEADER` | Server only | Blank until origin locking and header overwrite are verified; then exactly `cf-connecting-ip` or `x-real-ip`. |
| `NUXT_CONTACT_CLIENT_IP_HEADER` | Server only | Legacy contact-only fallback. Leave blank when the shared trusted header is used. |
| `NUXT_PUBLIC_TURNSTILE_MANAGED_SITE_KEY` | Public | Managed widget sitekey. |
| `NUXT_PUBLIC_TURNSTILE_INVISIBLE_SITE_KEY` | Public | Invisible widget sitekey. |
| `NUXT_TURNSTILE_MANAGED_SECRET` | Server only | Secret paired with the Managed sitekey. |
| `NUXT_TURNSTILE_INVISIBLE_SECRET` | Server only | Secret paired with the Invisible sitekey. |
| `NUXT_TURNSTILE_HOSTNAMES` | Server only | Comma-separated exact hostnames returned by Siteverify; one active deployment hostname is preferred. |
| `NUXT_CONTACT_CAPTCHA_PROVIDER` | Server configuration | `none` or `turnstile`; controls contact. |
| `NUXT_GUEST_ORDER_CAPTCHA_PROVIDER` | Server configuration | `none` or `turnstile`; controls guest order lookup. |
| `NUXT_NEWSLETTER_CAPTCHA_PROVIDER` | Server configuration | `none` or `turnstile`; controls newsletter. |
| `NUXT_LOGIN_CAPTCHA_PROVIDER` | Server configuration | `none` or `turnstile`; controls login/register start. |
| `NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER` | Public/runtime mirror | Generated from the private provider setting at container start. Do not configure independently. |
| `NUXT_PUBLIC_GUEST_ORDER_CAPTCHA_PROVIDER` | Public/runtime mirror | Generated from the private provider setting at container start. Do not configure independently. |
| `NUXT_PUBLIC_NEWSLETTER_CAPTCHA_PROVIDER` | Public/runtime mirror | Generated from the private provider setting at container start. Do not configure independently. |
| `NUXT_PUBLIC_LOGIN_CAPTCHA_PROVIDER` | Public/runtime mirror | Generated from the private provider setting at container start. Do not configure independently. |
| `NUXT_SHOPIFY_BUYER_IP_HEADER` | Server only | Same trusted overwritten ingress header used when forwarding buyer IP to Shopify; blank until verified. |
| `NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS` | Server only | Optional comma-separated exact additional verified checkout/account hosts. The configured `NUXT_SHOPIFY_STORE_DOMAIN` is trusted separately. No URLs or wildcards. |
| `NUXT_CUSTOMER_SESSION_SECRET` | Server only | Stable random secret of at least 32 characters for encrypted customer sessions. |
| `NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ACCESS_TOKEN` | Public | Shopify public Storefront token for Customer Privacy only; never an Admin or private Storefront token. |
| `NUXT_PUBLIC_SHOPIFY_PRIVACY_CHECKOUT_ROOT_DOMAIN` | Public | Bare hostname of a verified Shopify-connected checkout under the same registrable root as the storefront (for example `checkout.ozero.com`). This is the supported production consent-sharing topology and must be smoke-tested at checkout. |
| `NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ROOT_DOMAIN` | Public | Bare storefront cookie root: `ozero.cc` on the temporary site and `ozero.com` after cutover. |

Production example, with secret placeholders:

```dotenv
NUXT_PUBLIC_SITE_URL=https://ozero.com
NUXT_SECURITY_RATE_LIMIT_KEY=<GENERATE_STRONG_STABLE_HMAC_KEY>
NUXT_SECURITY_TRUSTED_CLIENT_IP_HEADER=cf-connecting-ip
NUXT_SHOPIFY_BUYER_IP_HEADER=cf-connecting-ip

NUXT_PUBLIC_TURNSTILE_MANAGED_SITE_KEY=<MANAGED_PRODUCTION_SITEKEY>
NUXT_PUBLIC_TURNSTILE_INVISIBLE_SITE_KEY=<INVISIBLE_PRODUCTION_SITEKEY>
NUXT_TURNSTILE_MANAGED_SECRET=<MANAGED_PRODUCTION_SECRET>
NUXT_TURNSTILE_INVISIBLE_SECRET=<INVISIBLE_PRODUCTION_SECRET>
NUXT_TURNSTILE_HOSTNAMES=ozero.com
NUXT_CONTACT_CAPTCHA_PROVIDER=turnstile
NUXT_GUEST_ORDER_CAPTCHA_PROVIDER=turnstile
NUXT_NEWSLETTER_CAPTCHA_PROVIDER=turnstile
NUXT_LOGIN_CAPTCHA_PROVIDER=turnstile

NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS=
NUXT_PUBLIC_SHOPIFY_PRIVACY_CHECKOUT_ROOT_DOMAIN=<VERIFIED_SHOPIFY_CONNECTED_SAME_ROOT_CHECKOUT_HOST>
NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ROOT_DOMAIN=ozero.com
```

The two trusted-IP settings above are safe only after the origin checklist in the Cloudflare runbook passes. Store real values in `/srv/ozero/shared/storefront.env` or an approved secret manager, never in Git. A `*.myshopify.com` checkout cannot share the storefront's consent cookie because it is cross-root. Treat that as a documented unsupported consent-handoff exception requiring explicit privacy/legal acceptance and observed checkout behavior; do not present it as the production default or assume the environment variable makes consent portable.

## Browser response policy

Nuxt applies these headers globally without replacing stricter private-route values:

```text
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), usb=()
X-Permitted-Cross-Domain-Policies: none
Strict-Transport-Security: max-age=31536000
```

HSTS is emitted only for an HTTPS deployment. During migration it intentionally omits `includeSubDomains` and `preload`; mail and other subdomains are outside the storefront rollout.

Content Security Policy remains `Content-Security-Policy-Report-Only`. The generated policy allows the exact configured Shopify/checkout/privacy origins, Turnstile, current media/CDN hosts, and analytics hosts only when analytics is enabled. It contains no `'unsafe-eval'`; it temporarily retains `'unsafe-inline'` for the current Nuxt/GTM integration. There is no local CSP report collector. Review browser and approved managed-reporting telemetry before a separate enforced-CSP change.

Normal pages use `frame-ancestors 'none'`. The exact `/shopify/account-requests` page and localized equivalents preserve the existing Shopify Admin embedding policy and remove `X-Frame-Options`. Do not add global `X-Frame-Options`, COOP, COEP, or CORP; those can break merchant embedding, Checkout Kit, or third-party media.

Guarded public-mutation routes establish `Cache-Control: no-store` as their baseline. Private account, cart, checkout, order, and login HTML routes add the stricter `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`, and applicable `X-Robots-Tag` restrictions; sensitive API handlers add `private` where implemented. Do not weaken the `no-store` baseline or claim that every API response carries the `private` directive.

## Shopify-hosted checkout boundary

The browser calls `POST /api/shopify/checkout`; Nuxt verifies origin/content type/body length, applies IP/cart/session limits, validates the cart and the `x-ozero-session` binding, rechecks customer state around the upstream call, and returns a server-validated HTTPS checkout URL. The browser then enters Shopify Hosted Checkout or Checkout Kit.

Shopify owns payment details and checkout-side bot/payment controls. Nuxt must still guard its preparation endpoint because it can mutate buyer identity, consume Storefront API capacity, disclose a privileged checkout URL, and create expensive upstream work. Use path rate limiting and session/cart binding there, but no Turnstile or blanket Cloudflare challenge.

## Observability and incident response

Monitor by route, status, release, and Cloudflare Ray ID:

- Turnstile 403 (visitor token/action/hostname) versus 503 (configuration/provider availability).
- 401/403/429 volume and `Retry-After`; contact/newsletter/login/order-lookup success rates.
- cart 409/422/429, shipping failures, checkout-preparation failures, Checkout Kit retry/completion, and Shopify-hosted completion.
- OAuth callback/state errors, merchant/App Bridge failures, webhook signature failures and delivery retries.
- CSP Report-Only violations, Cloudflare origin errors, AOP failures, and any successful direct-origin probe.

Log request IDs and HMAC-derived identifiers only. Never log raw request bodies for sensitive routes, Turnstile tokens, secrets, cookies, authorization headers, complete emails, complete order numbers, or payment data.

Incident triage:

1. Confirm release ID, active hostname, `NUXT_PUBLIC_SITE_URL`, and build/runtime domain agreement.
2. Confirm provider parity, widget/sitekey-secret pairing, action, and `NUXT_TURNSTILE_HOSTNAMES`.
3. Separate WAF blocks from application 403/429 and Siteverify/provider 503.
4. Verify Cloudflare proxy, Full (strict), AOP, current IP allowlists, OpenResty real-IP normalization, and direct-origin denial.
5. Recheck exclusions for OAuth callbacks, signed webhooks, merchant routes, and authenticated account routes.
6. Check Shopify/provider status and signed delivery logs without replaying non-idempotent requests.

## Rotation and recovery

- Turnstile: install the replacement sitekey/secret pair in a pending release, smoke-test every mapped action, then revoke the old secret only after rollback consequences are accepted.
- Rate-limit HMAC: rotate only in a planned release; active in-memory buckets reset. Never reuse customer-session or provider credentials as this key.
- Customer session: rotating `NUXT_CUSTOMER_SESSION_SECRET` signs all customers out. Keep it stable through ordinary releases and coordinate a deliberate reauthentication event.
- Shopify/provider credentials: rotate in the provider first only when an overlap mechanism exists; otherwise stage the new runtime environment and release atomically. Retire old release snapshots that contain revoked credentials.
- Suspected disclosure: disable the affected provider/action if necessary, rotate immediately, search logs and diffs for the value without printing it, and preserve timestamps/request IDs for investigation.

An application rollback can set an affected CAPTCHA provider back to `none` and deploy a previous image, while retaining WAF, AOP, and firewall controls. A domain rollback must restore the image, runtime site URL, DNS/vhost, Shopify URLs, privacy roots, webhook destinations, and Turnstile hostname validation together; see the [cutover runbook](domain-cutover-runbook.md).
