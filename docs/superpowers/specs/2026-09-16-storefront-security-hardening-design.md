# Storefront Security Hardening Design

## 1. Goal

Harden the Nuxt storefront for a short-lived `ozero.cc` test deployment and a controlled move to the canonical `https://ozero.com` origin. The implementation must reduce automated abuse without adding friction to cart, shipping, or Shopify-hosted checkout, and it must preserve the existing Shopify customer, checkout, webhook, and merchant-embedding flows.

The work covers application code, deployment contracts, automated tests, and operator runbooks. Live Cloudflare, Shopify, DNS, firewall, and 1Panel changes remain explicit operator steps because the canonical domain is still being transferred and production secrets must not enter the repository or chat.

## 2. Fixed Decisions

- Canonical production origin: `https://ozero.com`.
- Alias: `https://www.ozero.com/*` permanently redirects to the same path and query on `https://ozero.com`.
- Temporary origin: `https://ozero.cc`, globally non-indexable.
- Only exact storefront hosts may redirect. `*.ozero.cc` must never be redirected because mail services use `mail.ozero.cc`, `mail-api.ozero.cc`, `mail-www.ozero.cc`, and `mail-docs.ozero.cc`.
- Contact and guest order lookup use a Managed Turnstile widget.
- Newsletter and customer login/register use an Invisible Turnstile widget.
- Cart, shipping, checkout, authenticated account mutations, webhooks, and merchant routes do not use Turnstile.
- CSP ships in Report-Only mode. Enforced CSP is a later rollout after production violation data is reviewed.
- HSTS ships without `includeSubDomains` or `preload` while domain and subdomain ownership is still changing.
- No cross-domain migration bridge is built for cookies, local cart, wishlist, analytics, or consent state. Test users reauthenticate and recreate local state after the move.
- No new JavaScript dependency is required for Turnstile; use the canonical Cloudflare script and the existing Nuxt/Vue runtime.

## 3. Architecture

Security is layered rather than delegated to a single control:

```text
Browser
  -> Cloudflare WAF / path rate limits / DDoS protection
  -> origin access restriction (Cloudflare-only HTTPS)
  -> 1Panel/OpenResty trusted proxy boundary
  -> Nuxt exact-Origin and bounded-JSON guard
  -> application IP/business-key rate limits
  -> Turnstile Siteverify on selected actions
  -> existing Shopify/contact business service
```

Cloudflare edge controls absorb floods and known malicious traffic. Application guards remain authoritative for exact origin, request shape, business keys, and Turnstile action/hostname validation. Shopify continues to own hosted checkout and payment protection.

## 4. Turnstile Design

### 4.1 Widgets and actions

Two widgets are used because mode is a widget-level property:

| Widget | Mode | Actions |
|---|---|---|
| `ozero-sensitive-managed` | Managed | `contact`, `guest_order_lookup` |
| `ozero-low-friction-invisible` | Invisible | `newsletter`, `login` |

Cloudflare widget hostname configuration may temporarily contain both `ozero.cc` and `ozero.com` during the migration. Each deployed Nuxt instance must still validate exactly one deployment hostname through `NUXT_TURNSTILE_HOSTNAMES`.

Local tests use Cloudflare's published test sitekeys/secrets. Production widgets must not authorize localhost.

### 4.2 Client component

Create `components/security/TurnstileChallenge.client.vue` with one responsibility: own one explicit-render Turnstile widget instance.

The component:

- loads `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` once;
- stores its own widget ID, so footer and popup instances cannot share tokens;
- supports Managed rendering that emits a verified token;
- supports Invisible `execute(): Promise<string>`;
- clears tokens on expiry, error, or timeout;
- exposes `reset()` and responds to a `resetKey` prop;
- resets after every submitted request, successful or failed;
- removes its widget and rejects pending executions on unmount;
- never receives or exposes a Turnstile secret.

Contact and guest-order forms use their existing CAPTCHA slots and reset counters. Newsletter popup, footer, and Shopify login panel execute their own Invisible component immediately before their API request.

### 4.3 Server verification

Create `server/utils/security/turnstile.ts`. It calls the canonical Siteverify endpoint with a ten-second timeout and validates all of the following:

- provider is explicitly `turnstile`;
- token is a non-empty string no longer than 2,048 characters;
- the selected server secret exists;
- at least one exact expected hostname is configured;
- Siteverify returns HTTP success and valid JSON;
- `success === true`;
- returned `action` exactly equals the endpoint action;
- returned `hostname` is in the deployment allowlist.

Invalid/missing/expired/replayed tokens, action mismatch, and hostname mismatch map to a sanitized 403. Missing configuration, timeout, network failure, non-2xx response, or malformed provider response fail closed as a retryable 503. Tokens, secrets, cookies, authorization headers, complete emails, and complete order numbers are never logged.

### 4.4 Runtime configuration

```dotenv
# Public sitekeys
NUXT_PUBLIC_TURNSTILE_MANAGED_SITE_KEY=
NUXT_PUBLIC_TURNSTILE_INVISIBLE_SITE_KEY=

# Server-only secrets and exact deployment hostnames
NUXT_TURNSTILE_MANAGED_SECRET=
NUXT_TURNSTILE_INVISIBLE_SECRET=
NUXT_TURNSTILE_HOSTNAMES=ozero.cc

# Per-surface gates
NUXT_CONTACT_CAPTCHA_PROVIDER=turnstile
NUXT_GUEST_ORDER_CAPTCHA_PROVIDER=turnstile
NUXT_NEWSLETTER_CAPTCHA_PROVIDER=turnstile
NUXT_LOGIN_CAPTCHA_PROVIDER=turnstile
```

Production values are stored in `/srv/ozero/shared/storefront.env` or the platform secret manager, never committed. A route with provider `turnstile` and missing verifier configuration must fail closed rather than silently bypass validation.

## 5. Public Mutation Guard

### 5.1 Shared units

Create focused utilities:

- `server/utils/security/json-mutation.ts`: exact-origin/fetch-metadata/content-type checks and bounded streaming JSON parsing;
- `server/utils/security/client-ip.ts`: resolve socket IP or one explicitly configured, ingress-overwritten trusted header;
- `server/utils/security/rate-limit.ts`: capacity-bounded, hashed-key, per-process fallback rate limiter;
- `server/utils/security/route-guards.ts`: endpoint policy composition and sanitized 4xx/429 errors.

The required processing order is:

```text
set no-store
-> validate configured site origin
-> require exact Origin
-> reject cross-site fetch metadata
-> require application/json
-> resolve trusted client IP
-> apply cheap IP/global limits
-> validate Content-Length
-> stream-read actual bytes up to the endpoint limit
-> parse JSON
-> apply business-key limits
-> verify Turnstile where required
-> call the existing handler
```

`X-Forwarded-For` is never trusted. `CF-Connecting-IP` or `X-Real-IP` may be selected only after the origin is restricted and OpenResty overwrites the configured header. Until then, the socket IP is used and Turnstile `remoteip` may be omitted.

Limiter keys are HMAC-SHA-256 digests using a server-only key. Raw IPs, emails, cart IDs, and session IDs are not retained. A full limiter fails closed. Expired entries are removed incrementally rather than scanning the full map on every request. These process-local limits are a second layer; Cloudflare path/IP rules are still required for multi-instance and restart-resistant protection.

### 5.2 Initial limits

Initial values favor normal storefront behavior and are tuned after observing 429s:

| Surface | IP/global limit | Business-key limit |
|---|---:|---:|
| Cart create | 20 / 15 min | none |
| Cart read | 120 / min | cart 240 / 15 min |
| Cart write | 60 / min | cart 60 / 15 min |
| Shipping | 20 / 15 min | cart 12 / 15 min |
| Checkout | 20 / 15 min | cart 8 / 15 min; session 8 / 15 min |
| Newsletter | 20 / 15 min | email 10 / 15 min |
| Login | 30 / 15 min | email 10 / 15 min |
| Contact | preserve 5 / 15 min | one concurrent body per IP |
| Guest order | 10 / 15 min; global 120 / min | email 5 / 15 min |

Every 429 response includes an accurate `Retry-After`. Cart, shipping, and checkout never add CAPTCHA; they rely on origin checks, bounded bodies, application limits, edge limits, cart/session binding, and Shopify's checkout boundary.

### 5.3 Body limits

- Contact: preserve the existing 14,000,000-byte streaming limit and attachment validation.
- Cart: 262,144 bytes.
- Shipping: 65,536 bytes.
- Checkout: 8,192 bytes.
- Login: 4,096 bytes measured as bytes, not JavaScript characters.
- Guest order: preserve 4,096 bytes.
- Newsletter: preserve 2,048 bytes while adding the token.

## 6. Browser Security Headers

Create a pure header builder in `server/utils/security/headers.ts` and apply it from `server/plugins/storefront-response.ts` without overwriting stricter private-route headers.

Immediately enforced headers:

```text
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), usb=()
X-Permitted-Cross-Domain-Policies: none
Strict-Transport-Security: max-age=31536000
```

HSTS is emitted only for configured HTTPS deployments. Private pages keep `Referrer-Policy: no-referrer` and `Cache-Control: private, no-store`.

Do not add COOP/COEP/CORP policies in this release because they can interfere with Checkout Kit's cross-origin popup and third-party media. Do not globally add `X-Frame-Options: DENY`; the Shopify merchant page must remain embeddable.

### 6.1 CSP Report-Only

The initial Report-Only policy contains:

- `default-src 'self'`;
- `base-uri 'self'`;
- `object-src 'none'`;
- `form-action 'self'`;
- deployment-specific `frame-ancestors`;
- Turnstile in `script-src` and `frame-src`;
- Shopify privacy script in `script-src`;
- exact Shopify storefront/checkout domains in `connect-src`;
- GTM/GA hosts only when analytics is enabled;
- current image, video, font, worker, and Nuxt inline-style requirements.

The policy does not add `'unsafe-eval'`. It temporarily keeps `'unsafe-inline'` for Nuxt/GTM compatibility and therefore is telemetry, not a claim of complete XSS prevention. A later enforced-CSP task introduces nonces or hashes after violation review.

Normal pages use `frame-ancestors 'none'`. `/shopify/account-requests` uses the existing exact Shopify Admin policy in both enforced and report-only headers and still removes `X-Frame-Options`.

No local CSP report receiver is added in this release. Operators collect violations through browser validation and an approved managed reporting destination; this avoids creating another public write endpoint that stores potentially sensitive URLs.

## 7. Domain and Deployment Contract

### 7.1 Build and release

- GitHub Actions requires an explicit `SITE_URL`; it no longer silently defaults to `ozero.cc`.
- The exact allowlist is `https://ozero.cc` and `https://ozero.com`.
- Docker builds also require an explicit `SITE_URL`.
- Build metadata, image labels, runtime environment, and release manifest must agree.
- Tests cover both allowed domains and reject `www`, HTTP, trailing slashes, paths, queries, and cross-domain image/runtime combinations.
- Production Nuxt DevTools are disabled.

### 7.2 Canonical consistency

All deployment contracts, env examples, Shopify app URLs, OAuth docs, analytics docs, canonical URLs, hreflang, and sitemap examples use `https://ozero.com`. `www.ozero.com` appears only as a redirect source.

The temporary domain remains non-indexable. Formal cutover requires a fresh `ozero.com` build. Copying the test OpenResty vhost's global `X-Robots-Tag: noindex` or `Disallow: /` into production is forbidden.

### 7.3 Shopify

Before cutover, register and validate:

- callback: `https://ozero.com/api/shopify/auth/callback`;
- JavaScript origin: `https://ozero.com`;
- one exact logout URI registered with Shopify;
- app URL and redirect URLs using the apex domain;
- actual webhook destinations using the apex domain;
- actual checkout hostname and Customer Privacy roots.

The application uses one fixed logout URI to avoid locale-specific allowlist mismatches. Locale restoration occurs after returning to the storefront. Webhooks are updated directly and never depend on redirects.

### 7.4 Redirects

After the new origin passes validation:

- exact `www.ozero.com` GET/HEAD requests redirect to apex;
- exact `ozero.cc` and optional `www.ozero.cc` GET/HEAD requests redirect to apex;
- path and query are preserved;
- POST/webhook traffic is not redirected;
- `mail*.ozero.cc` remains untouched.

## 8. Origin Protection and Cloudflare Runbook

The immediate production baseline keeps the existing loopback-only Node binding and requires all of the following before trusting `CF-Connecting-IP`:

1. DigitalOcean/firewall allowlists current Cloudflare IP ranges on 80/443 and restricts SSH to the administrator's source range;
2. Authenticated Origin Pulls is enabled at Cloudflare and its client certificate is enforced by OpenResty;
3. OpenResty accepts `CF-Connecting-IP` only from explicitly configured Cloudflare proxy ranges and overwrites, rather than forwards, the client-IP header supplied to Nuxt.

Cloudflare Tunnel remains an optional later replacement for the public-port allowlist when migration risk is lower. It is not required for the temporary-domain release.

Full (strict) TLS is required but is not treated as origin isolation by itself.

The Cloudflare runbook defines:

- proxied DNS and certificate checks;
- Managed WAF enablement;
- path-specific rate limits for contact, order lookup, newsletter, login, cart, shipping, and checkout;
- exclusions for verified webhooks and merchant app paths;
- no blanket challenge on checkout or Shopify callbacks;
- exact-host redirect rules;
- validation that direct origin-IP access fails;
- monitoring of Turnstile failures, 401/403/429 spikes, checkout failures, and webhook signature failures.

Thresholds are documented as starting values, not immutable guarantees, because Cloudflare plan capabilities and traffic baselines vary.

## 9. Error and Privacy Behavior

- Every protected action fails closed when required validation cannot complete.
- User messages remain retryable and do not reveal whether an email, customer, or order exists.
- Provider and Shopify errors remain scrubbed at API boundaries.
- Security logs use request IDs and hashed identifiers, not token or PII values.
- Invisible Turnstile use is disclosed in the privacy policy with a reference to Cloudflare's Turnstile Privacy Addendum.
- No payment data is processed or logged by Nuxt.

## 10. Testing Strategy

### 10.1 Unit and route tests

- Siteverify: success, missing/oversized token, provider error, timeout, malformed JSON, non-2xx, action mismatch, hostname mismatch, and replay rejection behavior.
- Client widget: one script load, independent instances, Managed token emission, Invisible execution, expiry/error, reset, unmount, and retry.
- JSON guard: missing/wrong Origin, cross-site metadata, content type, declared and actual body limits, and multibyte length.
- Client IP: socket fallback, trusted exact header, malformed/multiple/spoofed values, and unconfigured header rejection.
- Limiter: IP and business keys, HMAC storage, expiration, capacity, retry timing, and fail-closed behavior.
- Routes: rejection occurs before body parsing or Shopify/provider calls; 429 responses include `Retry-After`.
- Headers: public/private/API/404 behavior and merchant embedding policy preservation.
- Deployment: both allowed domains, all invalid variants, image/runtime mismatch, canonical, robots, noindex, sitemap, and OAuth callback generation.

### 10.2 Project gates

Run:

```text
pnpm test
pnpm typecheck
pnpm lint
pnpm test:deploy
pnpm build:dev
```

Run focused tests after each task before the full gates.

### 10.3 Live validation

After keys and test-domain environment values are installed:

- one successful request for each protected action;
- replay the same token and verify rejection;
- retry after a failed business request and verify a fresh token;
- verify checkout, Checkout Kit, privacy banner, App Bridge, GTM, and media under CSP Report-Only;
- verify direct origin access is denied;
- verify no secrets or tokens appear in browser payloads, logs, HTML, or diffs.

## 11. Rollout

1. Land domain/deployment contract and production DevTools fix.
2. Land shared request guard, client-IP resolver, rate limiter, and public mutation route protections.
3. Land Turnstile verifier and client component with providers disabled by default.
4. Wire Managed and Invisible surfaces.
5. Land security headers and CSP Report-Only.
6. Land documentation, WAF/origin runbook, privacy disclosure, and README links.
7. Install test-domain widget keys/secrets outside Git and enable the four providers.
8. Validate `ozero.cc` end to end.
9. When `ozero.com` is controllable, complete DNS/TLS/origin/Shopify/Turnstile preparation.
10. Build and deploy the `ozero.com` image, validate, then enable exact-host redirects.
11. Observe for at least one business cycle before removing temporary callback/hostname entries.

## 12. Rollback

Application rollback disables per-surface CAPTCHA providers and deploys the previous image while retaining origin and WAF protection. Domain rollback restores the previous image and runtime site URL together with DNS, vhost, GitHub `SITE_URL`, Shopify callback/logout/app/webhook configuration, privacy roots, and Turnstile hostname validation. Container rollback alone is not a complete domain rollback.

## 13. Non-Goals

- Moving the application to Cloudflare Workers.
- Replacing Shopify checkout or payment controls.
- Adding Turnstile to routine cart, shipping, checkout, authenticated account, or webhook traffic.
- Cross-domain transfer of browser-local state.
- Enforcing CSP before Report-Only telemetry is reviewed.
- Creating or storing production secrets in the repository.
- Automating the pending registrar transfer.
