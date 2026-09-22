# Cloudflare CDN and Core Web Vitals Implementation Plan

> **For Codex:** Execute inline with `superpowers:executing-plans`, applying TDD to behavior changes and recording verification evidence.

**Goal:** Add a safe Cloudflare Free cache architecture and reduce homepage image/JavaScript work while preserving dynamic PDP and customer flows.

**Architecture:** Nuxt emits explicit cache intent, OpenResty serves immutable build assets, and Cloudflare is the sole edge HTML/image cache. Public HTML is allowlisted for five minutes; all personalized, transactional, API, PDP, and unsafe-method traffic is bypassed. Image delivery stays on same-origin Nuxt IPX and is cached at Cloudflare.

**Tech Stack:** Nuxt 4, Vue 3, `@nuxt/image`, Vitest, OpenResty, Docker Compose, Cloudflare Cache Rules Free.

**Spec:** `docs/superpowers/specs/2026-09-22-cloudflare-cdn-cwv-design.md`

## Global Constraints

- Do not touch or overwrite the original checkout's existing uncommitted README/email/product changes.
- Do not cache `/product/**`, private/transaction routes, `/api/**`, non-GET/HEAD, authorization-bearing requests, or requests carrying `__Host-ozero_customer`.
- Preserve `/_nuxt/builds/latest.json` as proxied `no-store`.
- Apply Cloudflare mutations only after exporting the current rules/settings state.
- Use scoped changes and the existing deployment/rollback mechanism.

### Task 1: Encode the origin cache contract

**Files:**
- Modify: `test/unit/config/nuxt-config.test.ts`
- Modify: `nuxt.config.ts`

**Interfaces:** Produces the origin `Cache-Control` contract consumed by Cloudflare rules and live header verification.

1. Extend the config test return type to expose `routeRules`.
2. Add failing table-driven tests for immutable `/_nuxt/` and `/_ipx/`, five-minute public allowlist routes, and no-store PDP/private/API/latest routes.
3. Run `pnpm test test/unit/config/nuxt-config.test.ts`; expected failure: missing cache rules.
4. Add the minimal explicit route rules, including `payment` in private sections.
5. Re-run the focused test; expected: pass.

### Task 2: Optimize hero and product-card image delivery

**Files:**
- Modify: `test/unit/components/sections/HeroSection.test.ts`
- Modify: `test/unit/components/product/ProductCard.test.ts`
- Modify: `components/sections/HeroSection.vue`
- Modify: `components/product/ProductCard.vue`

**Interfaces:** Produces deterministic `/_ipx/` URLs and priority/loading hints consumed by browsers and the Cloudflare image cache rule.

1. Upgrade the NuxtImg test stubs so attributes are observable.
2. Add failing tests for hero priority/sizes/dimensions/format and product-card lazy responsive images.
3. Add a failing interaction test proving the alternate card image is absent initially and appears after hover/focus intent.
4. Run both focused test files; expected failures must identify missing hints/eager alternate image.
5. Implement only the required NuxtImg properties and intent state.
6. Re-run both focused test files; expected: pass.

### Task 3: Remove duplicate/eager overlays and defer invisible Turnstile

**Files:**
- Modify: `app/app.vue`
- Modify: `app/layouts/default.vue`
- Modify: `components/search/SearchModal.vue`
- Modify: `components/security/TurnstileChallenge.client.vue`
- Modify: `test/unit/components/security/TurnstileChallenge.test.ts`
- Add or modify a focused app/layout test if current Nuxt mounting utilities support the async shell cleanly.

**Interfaces:** Overlay store state controls lazy component mounting; invisible challenge `execute()` becomes the trigger for `loadTurnstile()`.

1. Add a failing Turnstile test proving invisible mode does not load on mount but does load and execute on demand; keep managed-mode eager behavior covered.
2. Run the focused Turnstile test; expected: current invisible mount calls the loader.
3. Change invisible initialization to occur in `execute()` and retain managed initialization on mount.
4. Remove the layout newsletter instance. Use `LazyNewsletterPopup`, `LazySearchModal`, and `LazyCartDrawer` with state-based mounting. Make the search discovery watcher immediate so first-open mounting still loads its data.
5. Add/adjust focused behavior coverage where feasible without source-text assertions.
6. Re-run focused tests; expected: pass.

### Task 4: Update and validate OpenResty asset caching

**Files:**
- Modify: `deploy/openresty-assets.conf`

**Interfaces:** OpenResty supplies browser cache headers for files served directly from `/ozero-static`; Cloudflare consumes the same immutable contract.

1. Capture the current live `/_nuxt/` header (one-hour origin/browser cache) as RED evidence.
2. Change `expires 1h` to one year and add an always-applied immutable Cache-Control header without changing `latest.json`.
3. Run local deployment tests and production build packaging checks.
4. On the VPS, install the tracked include, run `openresty -t`, and only then reload; expected: syntax success and live immutable header.

### Task 5: Documentation and complete local verification

**Files:**
- Add: `docs/cloudflare-cdn-cwv.md`
- Modify: `README.md` (isolated branch version only; reconcile original dirty README at merge time)

**Interfaces:** Runbook documents the exact Cloudflare expressions, rollback, release purge, and verification matrix.

1. Document the cache matrix, rules, deployment order, purge procedure, diagnostics, and rollback.
2. Add a concise README link to the runbook.
3. Run `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, and deployment tests; expected: all exit 0.

### Task 6: Deploy application and OpenResty changes

**Files:** Production release state under `/srv/ozero` and the active 1Panel/OpenResty include.

**Interfaces:** The deployed app emits the tested origin headers; OpenResty serves the built assets from the active release.

1. Record current container image/release and configuration checksums.
2. Deploy through `scripts/deploy/release.py` using the existing health check and rollback behavior.
3. Validate container health, homepage, PDP, private/API responses, and OpenResty configuration.
4. Stop and roll back if health or cache-safety checks fail.

### Task 7: Apply Cloudflare rules and verify production

**Files:** Cloudflare zone `ozero.com`; documentation snapshot under `docs` contains no secrets.

**Interfaces:** Cloudflare rules consume the route/header contracts from Tasks 1 and 4.

1. Export current zone cache rules and relevant settings.
2. Create/update one `http_request_cache_settings` ruleset with immutable assets, IPX, public HTML allowlist, and final sensitive bypass rules.
3. Enable Early Hints; retain all explicitly deferred features unchanged.
4. Purge affected HTML/assets.
5. Request each cache class twice and record `CF-Cache-Status`, `Age`, `Cache-Control`, and content correctness.
6. Re-run the mobile performance trace under the baseline profile and compare LCP/TTFB/CLS.

## Review Focus

- Any path or cookie combination that could cache customer-specific content.
- Rule ordering/precedence and `latest.json` overlap with `/_nuxt/**`.
- Nuxt locale-prefixed route coverage without accidentally including PDP/private pages.
- First-open behavior of lazy search/cart/newsletter overlays.
- Invisible Turnstile concurrent execution, failure, reset, and unmount behavior.
- Image sizing that might crop or distort hero/product media.
- Release rollback correctness when old and new hashed assets coexist.

