# Storefront Security Hardening Implementation Plan

> **Spec:** `docs/superpowers/specs/2026-09-16-storefront-security-hardening-design.md`
>
> **Execution:** Use `superpowers:subagent-driven-development`. Each task follows strict red-green-refactor, is committed separately, and receives an independent spec/quality review before the next task.

## Goal

Ship repository-side security hardening for the temporary `https://ozero.cc` launch and the later canonical `https://ozero.com` cutover: strict deployment-domain contracts, bounded public mutation requests, layered rate limits, Managed/Invisible Cloudflare Turnstile, compatible security headers and CSP Report-Only, plus operator documentation for Cloudflare, OpenResty, Shopify, monitoring, rollout, and rollback.

## Global constraints

- Preserve Shopify-hosted checkout, Customer Account OAuth, Checkout Kit, Customer Privacy, App Bridge merchant embedding, and signed webhooks.
- Do not add Turnstile to cart, shipping, checkout, authenticated account mutations, merchant routes, or webhooks.
- Never trust `X-Forwarded-For`. Trust `CF-Connecting-IP` only when an explicit runtime flag/header selection is configured after edge/origin locking.
- Never commit Turnstile secrets, provider tokens, private API credentials, complete emails/order numbers, or production host certificates.
- Provider flags default to `none`; a configured `turnstile` provider fails closed if required server configuration is missing.
- Preserve the existing exact-origin and body controls on contact and guest-order routes while consolidating shared behavior where safe.
- CSP remains Report-Only. Do not add global `X-Frame-Options`, COOP, COEP, or CORP.
- HSTS has no `includeSubDomains` or `preload` during migration.
- Use existing dependencies only.
- Documentation belongs under `docs/`; update `README.md` at completion.
- Baseline note: before implementation, 1486/1487 tests passed; `test/unit/composables/useRestock.test.ts` repeatedly timed out in the pre-existing test `keeps the reminder unavailable until public configuration enables it`. Do not modify restock code as part of this plan unless a security change directly causes a new failure.

## Task 1: Lock deployment and canonical-domain contracts

**Files:**

- Modify: `.github/workflows/deploy.yml`
- Modify: `Dockerfile`
- Modify: `nuxt.config.ts`
- Modify: `.env.example`
- Modify: `.env.development.example`
- Modify: `.env.production.example`
- Modify: `shopify/newsletter/shopify.app.toml`
- Modify: `scripts/deploy/release.mjs`
- Modify: `scripts/deploy/release.py`
- Modify: `scripts/deploy/release.test.mjs`
- Modify: `scripts/deploy/release_test.py`
- Test/modify: relevant SEO/runtime configuration tests found under `test/unit/config/`, `test/unit/seo/`, and `test/unit/server/`

**Step 1 — RED:** Add deployment tests proving that only exact `https://ozero.cc` and `https://ozero.com` site URLs are accepted. Cases for `www`, HTTP, trailing slash, path, query, fragment, credentials, mixed image/runtime domains, and missing `SITE_URL` must fail.

**Step 2 — Verify RED:** Run `pnpm test:deploy` and the focused Nuxt configuration tests; confirm the new missing/default and invalid-domain cases fail for the intended reason.

**Step 3 — GREEN:**

- Remove the workflow's silent `ozero.cc` default; require an explicit environment/repository `SITE_URL`.
- Make build and release validation share the exact two-origin allowlist.
- Remove the Dockerfile's implicit site URL and make the build argument mandatory.
- Disable Nuxt DevTools in production while preserving development behavior.
- Normalize production examples, Shopify app URL/redirect URL, and canonical references to apex `https://ozero.com`; keep `ozero.cc` only where a test-deployment value is intentional.
- Preserve the existing `ozero.cc` noindex behavior and `ozero.com` indexability rule.

**Step 4 — Verify GREEN:** Run `pnpm test:deploy`, focused config/SEO tests, `pnpm typecheck`, and inspect `git diff --check`.

**Step 5 — Commit:** `git commit -m "security: lock deployment domain contracts"`

## Task 2: Build shared public-mutation security primitives

**Files:**

- Create: `server/utils/security/json-mutation.ts`
- Create: `server/utils/security/client-ip.ts`
- Create: `server/utils/security/rate-limit.ts`
- Create: `server/utils/security/route-guards.ts`
- Create: `test/unit/server/security-json-mutation.test.ts`
- Create: `test/unit/server/security-client-ip.test.ts`
- Create: `test/unit/server/security-rate-limit.test.ts`
- Create: `test/unit/server/security-route-guards.test.ts`
- Modify: `nuxt.config.ts`
- Modify: `.env.example`
- Modify: `.env.development.example`
- Modify: `.env.production.example`

**Required public interfaces:**

```ts
export interface JsonMutationPolicy {
  allowedOrigin: string
  maxBytes: number
}

export function readBoundedJson<T>(event: H3Event, policy: JsonMutationPolicy): Promise<T>

export function resolveClientIp(event: H3Event, options: {
  trustedHeader?: 'cf-connecting-ip' | 'x-real-ip' | ''
}): string

export interface RateLimitDecision {
  allowed: boolean
  retryAfterSeconds: number
}

export function createSecurityRateLimiter(options: {
  capacity: number
  hmacKey: string
  now?: () => number
}): SecurityRateLimiter
```

Names may be refined during implementation, but the behavior below is binding.

**Step 1 — RED:** Write tests for exact Origin, `Sec-Fetch-Site`, `application/json`, declared body limit, streaming actual body limit, UTF-8 byte length, invalid JSON, missing configured origin, socket-IP fallback, exact configured proxy header, malformed/multiple IP header rejection, unconfigured header spoof rejection, HMAC-only key storage, expiry, capacity fail-closed, and accurate `Retry-After`.

**Step 2 — Verify RED:** Run only the four new test files and confirm failures are caused by missing modules.

**Step 3 — GREEN:** Implement the smallest utilities satisfying the tests. Required guard order:

```text
no-store -> configured origin -> exact Origin -> fetch metadata -> JSON content type
-> trusted client IP -> cheap IP/global limit -> Content-Length -> streamed bytes
-> JSON parse -> business-key limit -> endpoint handler
```

Use constant-time-safe HMAC keys with a server-only `NUXT_SECURITY_RATE_LIMIT_KEY`. Do not retain raw IP/email/cart/session values. Incrementally prune expired entries and cap the map. On a full map, deny with 429 rather than evicting an active unrelated key.

**Step 4 — Verify GREEN:** Run the four focused tests, `pnpm typecheck`, `pnpm lint -- server/utils/security test/unit/server/security-*.test.ts`, and `git diff --check`.

**Step 5 — Commit:** `git commit -m "security: add mutation guard primitives"`

## Task 3: Protect all public browser mutation routes

**Files:**

- Modify: `server/api/shopify/cart.post.ts`
- Modify: `server/api/shopify/shipping.post.ts`
- Modify: `server/api/shopify/checkout.post.ts`
- Modify: `server/api/shopify/newsletter.post.ts`
- Modify: `server/api/shopify/auth/login.post.ts`
- Modify: `server/api/contact.post.ts`
- Modify: `server/api/shopify/orders/track.post.ts`
- Modify: `server/utils/shopify/newsletter-guard.ts`
- Modify: route tests under `test/unit/server/shopify-cart*.test.ts`
- Modify: `test/unit/server/shopify-shipping-route.test.ts`
- Modify: `test/unit/server/shopify-checkout-route.test.ts`
- Modify: `test/unit/server/shopify-newsletter.test.ts`
- Modify: `test/unit/server/shopify-login-route.test.ts`
- Modify: `test/unit/server/contact-route.test.ts`
- Modify: `test/unit/server/guest-order-route.test.ts`

**Step 1 — RED:** Add route tests proving rejection occurs before Shopify/provider calls for wrong/missing Origin, cross-site metadata, non-JSON, oversized declared/actual bodies, malformed JSON, exhausted IP limits, and exhausted business-key limits. Assert 429 includes accurate `Retry-After`. Assert no CAPTCHA is required on cart/shipping/checkout.

**Step 2 — Verify RED:** Run the focused route tests and confirm each new case fails against current behavior.

**Step 3 — GREEN:** Apply shared guards with these byte limits and initial policies:

- Cart: 262,144 bytes; create 20/IP/15m; reads 120/IP/min + 240/cart/15m; writes 60/IP/min + 60/cart/15m.
- Shipping: 65,536 bytes; 20/IP/15m + 12/cart/15m.
- Checkout: 8,192 bytes; 20/IP/15m + 8/cart/15m + 8/session/15m.
- Newsletter: 2,048 bytes; 20/IP/15m + 10/email/15m.
- Login: 4,096 bytes; 30/IP/15m + 10/email/15m.
- Contact: preserve the existing 14,000,000-byte stream and attachment validation; 5/IP/15m plus one concurrent body read/IP.
- Guest order lookup: preserve 4,096 bytes; 10/IP/15m + 120/global/min + 5/email/15m.

Hash normalized business keys before storage. Preserve existing Shopify error scrubbing, contact attachment validation, guest-order enumeration resistance, and business behavior. The legacy `/api/checkout/create` route remains rejected by `server/middleware/legacy-commerce.ts` and is not re-enabled or duplicated. Do not add a permissive missing-Origin path for browser mutations.

**Step 4 — Verify GREEN:** Run all affected route tests plus Task 2 tests, `pnpm typecheck`, targeted ESLint, and `git diff --check`.

**Step 5 — Commit:** `git commit -m "security: guard public storefront mutations"`

## Task 4: Add fail-closed Turnstile server verification

**Files:**

- Create: `server/utils/security/turnstile.ts`
- Create: `test/unit/server/turnstile.test.ts`
- Modify: `server/api/contact.post.ts`
- Modify: `server/api/shopify/orders/track.post.ts`
- Modify: `server/api/shopify/newsletter.post.ts`
- Modify: `server/api/shopify/auth/login.post.ts`
- Modify: `server/utils/contact/guard.ts` as needed
- Modify: existing guest/newsletter/login/contact route tests
- Modify: `nuxt.config.ts`
- Modify: environment examples

**Step 1 — RED:** Add verifier tests for valid Managed/Invisible responses, missing and >2,048-byte tokens, missing secret/hostname, timeout, network error, non-2xx, malformed JSON, `success: false`, action mismatch, hostname mismatch, and duplicate/replayed token behavior. Add route tests showing provider `turnstile` invokes the verifier before business handlers and provider `none` preserves local/test behavior.

**Step 2 — Verify RED:** Run the new verifier and affected route tests; confirm missing implementation/seam wiring causes the failures.

**Step 3 — GREEN:** Implement `verifyTurnstile()` against `https://challenges.cloudflare.com/turnstile/v0/siteverify` with a ten-second timeout. Validate exact action and exact hostname allowlist. Map invalid user tokens to sanitized 403; map configuration/provider/network failures to retryable sanitized 503. Never log token, secret, full email, or full order number.

Add runtime configuration:

```dotenv
NUXT_PUBLIC_TURNSTILE_MANAGED_SITE_KEY=
NUXT_PUBLIC_TURNSTILE_INVISIBLE_SITE_KEY=
NUXT_TURNSTILE_MANAGED_SECRET=
NUXT_TURNSTILE_INVISIBLE_SECRET=
NUXT_TURNSTILE_HOSTNAMES=
NUXT_CONTACT_CAPTCHA_PROVIDER=none
NUXT_GUEST_ORDER_CAPTCHA_PROVIDER=none
NUXT_NEWSLETTER_CAPTCHA_PROVIDER=none
NUXT_LOGIN_CAPTCHA_PROVIDER=none
```

Bind exact actions: `contact`, `guest_order_lookup`, `newsletter`, and `login`.

**Step 4 — Verify GREEN:** Run focused verifier/route tests, `pnpm typecheck`, targeted ESLint, and `git diff --check`.

**Step 5 — Commit:** `git commit -m "security: verify turnstile challenges"`

## Task 5: Build the reusable Turnstile client component

**Files:**

- Create: `components/security/TurnstileChallenge.client.vue`
- Create: `services/security/turnstile-client.ts` only if script lifecycle logic needs a pure testable module
- Create: `test/unit/components/security/TurnstileChallenge.test.ts`
- Create: `test/unit/services/turnstile-client.test.ts` only if the service is created

**Component contract:**

```ts
interface Props {
  siteKey: string
  action: 'contact' | 'guest_order_lookup' | 'newsletter' | 'login'
  mode: 'managed' | 'invisible'
  resetKey?: number
}

// defineExpose
execute(): Promise<string>
reset(): void
```

The component emits `verified`, `expired`, and `error` as needed by visible Managed flows.

**Step 1 — RED:** Test one canonical script load, explicit rendering, isolated widget IDs for multiple instances, Managed token emission, Invisible `execute`, expiry/error/timeout rejection, reset-key behavior, reset after use, and unmount cleanup/rejection of pending execution.

**Step 2 — Verify RED:** Run the new component tests and confirm missing component/module failures.

**Step 3 — GREEN:** Implement explicit rendering with `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`. No secret enters props/runtime public config. Ensure footer and popup widgets are independent.

**Step 4 — Verify GREEN:** Run component/service tests, `pnpm typecheck`, targeted ESLint, and `git diff --check`.

**Step 5 — Commit:** `git commit -m "security: add turnstile client component"`

## Task 6: Wire Managed and Invisible challenges into user flows

**Files:**

- Modify: `app/pages/contact.vue`
- Modify: `components/contact/ContactForm.vue` only if slot contract needs adjustment
- Modify: `composables/useContactForm.ts`
- Modify: `components/order/GuestOrderLookup.vue`
- Modify: `composables/useGuestOrderLookup.ts`
- Modify: `services/api/guest-order.ts`
- Modify: `components/marketing/NewsletterPopup.vue`
- Modify: `components/layout/AppFooter.vue`
- Modify: `composables/useNewsletterSubscription.ts`
- Modify: `services/api/newsletter.ts`
- Modify: `components/auth/ShopifyLoginPanel.vue`
- Modify: `composables/useShopifyLogin.ts`
- Modify: `services/api/shopify-auth.ts`
- Modify: corresponding component/composable/API tests

**Step 1 — RED:** Add tests showing:

- Contact cannot submit under provider `turnstile` until Managed verification emits a token and resets after every request.
- Guest lookup has the same lifecycle and action `guest_order_lookup`.
- Footer and popup each execute their own Invisible widget immediately before subscription; no token is reused.
- Login/register obtains a fresh Invisible `login` token per POST and resets on success or failure.
- Provider `none` does not render/execute a widget and preserves existing development/test flow.

**Step 2 — Verify RED:** Run affected tests and verify current flows omit the required token/widget lifecycle.

**Step 3 — GREEN:** Wire public sitekeys/provider flags from runtime config, pass `captchaToken` only in request bodies, preserve existing errors/loading/accessibility, and reset tokens in `finally`. Do not put a Turnstile token in URL/query/local storage/cookie/analytics.

**Step 4 — Verify GREEN:** Run all affected component/composable/API tests, `pnpm typecheck`, targeted ESLint, and `git diff --check`.

**Step 5 — Commit:** `git commit -m "security: protect public forms with turnstile"`

## Task 7: Add compatible browser security headers and CSP telemetry

**Files:**

- Create: `server/utils/security/headers.ts`
- Create: `test/unit/server/security-headers.test.ts`
- Modify: `server/plugins/storefront-response.ts`
- Modify: `server/middleware/merchant-embedding.ts`
- Modify: `test/unit/utils/storefront-response.test.ts`
- Modify: `test/unit/server/merchant-embedding.test.ts`
- Modify: `nuxt.config.ts` if runtime host allowlists are needed

**Step 1 — RED:** Add tests for public/private/API/404 responses, HTTPS-only HSTS, preservation of stricter `no-referrer` and `private, no-store`, normal `frame-ancestors 'none'`, merchant route Shopify frame ancestors, absence of global XFO/COOP/COEP/CORP, and CSP sources required by Turnstile, Shopify privacy, checkout/storefront APIs, configured analytics, images/media/fonts/workers.

**Step 2 — Verify RED:** Run the three focused test files and confirm missing headers/policy composition causes failures.

**Step 3 — GREEN:** Add:

```text
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), usb=()
X-Permitted-Cross-Domain-Policies: none
Strict-Transport-Security: max-age=31536000
Content-Security-Policy-Report-Only: <composed policy>
```

Emit HSTS only for configured HTTPS deployment. Include `https://challenges.cloudflare.com` in both `script-src` and `frame-src`; do not add `unsafe-eval`. Keep temporary `unsafe-inline` only where current Nuxt/GTM behavior requires it. Do not add a local CSP report receiver.

**Step 4 — Verify GREEN:** Run focused tests, `pnpm typecheck`, targeted ESLint, and `git diff --check`.

**Step 5 — Commit:** `git commit -m "security: add storefront response policies"`

## Task 8: Document Cloudflare, origin, Shopify, rollout, and recovery operations

**Files:**

- Create: `docs/storefront-security-hardening.md`
- Create: `docs/cloudflare-turnstile-waf-runbook.md`
- Create: `docs/domain-cutover-runbook.md`
- Modify: `docs/digitalocean-deployment.md`
- Modify: `README.md`
- Modify: `.env.example`
- Modify: `.env.development.example`
- Modify: `.env.production.example`

**Step 1 — Documentation checks:** Cross-check every variable, action name, route, threshold, and command against committed implementation. Do not invent UI labels that are not stable; describe Cloudflare concepts and verification outcomes.

**Step 2 — Write runbooks:** Include:

- Widget creation: Managed `contact`/`guest_order_lookup`, Invisible `newsletter`/`login`, temporary `ozero.cc` + `ozero.com` hostname allowance, Cloudflare test keys for local automated tests only.
- WAF/path rate-limit starting values and exclusions for webhooks, OAuth callbacks, and merchant routes; no blanket checkout challenge.
- Immediate source-origin baseline: current Cloudflare IP allowlists on 80/443, restricted SSH, Authenticated Origin Pulls enforced by OpenResty, `set_real_ip_from` for Cloudflare ranges, `real_ip_header CF-Connecting-IP`, and direct-origin denial validation.
- Full (strict) TLS, proxied DNS, exact-host redirects, apex canonical, and explicit prohibition on wildcard `ozero.cc` redirects because mail subdomains exist.
- Shopify callback, JavaScript origin, fixed logout URI, app URL, webhook destinations, actual checkout/privacy roots, and privacy-policy Turnstile disclosure.
- Temporary noindex validation, production removal of noindex/Disallow, cookie/cart reauthentication expectation, monitoring, rollback, secret rotation, and incident checks.
- README links and a concise security architecture/required-env summary.

**Step 3 — Verify:** Run `pnpm test:deploy`; validate internal links/commands manually; run `git diff --check`. No test is added merely to grep prose.

**Step 4 — Commit:** `git commit -m "docs: add storefront security runbooks"`

## Task 9: Whole-branch verification and release readiness

**Files:** No intended production edits. Fixes must return to the owning task's implementer/review loop.

**Step 1 — Requirements audit:** Re-read the design and this plan. Produce a checklist covering every fixed decision, protected/unprotected route, header exception, domain, environment variable, operator-only action, rollback action, and documentation requirement.

**Step 2 — Secret and diff audit:** Run `git status --short`, `git diff --check`, inspect commit range, and scan changed files for accidental secrets/token fixtures/production credentials.

**Step 3 — Fresh automated gates:** Run in this order:

```powershell
pnpm test
pnpm typecheck
pnpm lint
pnpm test:deploy
pnpm build:dev
```

If the pre-existing Restock timeout remains the only full-suite failure, report it precisely and prove all security-focused suites independently pass. Do not describe the full suite as passing.

**Step 4 — Independent broad review:** Dispatch the most capable available reviewer with the spec, plan, complete commit-range diff package, test evidence, and known baseline issue. Address Critical/Important findings in one bounded fix round and re-review the fix.

**Step 5 — Handoff:** Summarize implemented controls, evidence, remaining operator actions, known baseline issue, and exact worktree/branch. Do not merge, push, publish, or alter live Cloudflare/Shopify/DNS/firewall state without separate user authorization.
