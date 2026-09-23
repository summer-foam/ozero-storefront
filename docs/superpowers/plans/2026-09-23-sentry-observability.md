# Sentry Observability Implementation Plan

> **For Codex:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task.

**Goal:** Add production-only Sentry error monitoring, 5% performance tracing, private source-map upload, email alerts, and Sentry Uptime checks for `https://ozero.com` without collecting customer PII or making storefront availability depend on Sentry.

**Architecture:** The official `@sentry/nuxt@10.75.2` module instruments both the Nuxt browser bundle and Nitro server. Shared pure monitoring helpers define enablement, filtering, and redaction; root Sentry client/server config files consume those helpers. Critical handled cart/checkout exceptions are captured explicitly, while automatic SDK capture covers unhandled Vue/Nitro errors. GitHub Actions passes the source-map token as a BuildKit secret and stamps every event/release with the existing immutable `OZERO_RELEASE_ID`. Sentry-side alerts and Uptime checks are configured in the existing `BML / ozero-nuxt` project through the official Sentry MCP where supported, with authenticated Sentry UI/API as the fallback for unsupported write operations.

**Tech Stack:** Nuxt 4.4.6, Nitro node-server, Vue 3, TypeScript, Vitest, pnpm 11, Docker BuildKit, GitHub Actions, `@sentry/nuxt@10.75.2`, Sentry SaaS/MCP.

---

## Fixed trial policy

- Production origin: `https://ozero.com` only. Do not add monitoring for `ozero.cc`, `www`, preview, localhost, or temporary tunnel domains.
- Sentry organization/project: `BML / ozero-nuxt`; verify the organization slug through MCP before writing build variables.
- Capture: 100% of error events and 5% of transactions.
- Disabled: Session Replay, Logs, Profiling, feedback widgets, and automatic user/PII collection.
- Privacy: never send user objects, email, phone, postal address, cookies, authorization headers, request bodies, query strings, Shopify customer/order/cart/checkout GIDs, or arbitrary business payloads.
- Noise: ignore expected/cancelled requests, browser-extension failures, and handled 4xx/business outcomes; preserve unexpected exceptions and all 5xx failures.
- Alerts: new issue, regression, and more than 5 error events in 5 minutes; email the Sentry member registered for this project.
- Uptime: `/api/health` every minute, homepage every 5 minutes, and `/product/ozero-thermal-glove` every 5 minutes; notify after two consecutive failures and on recovery.
- Failure mode: monitoring is fail-open. A missing DSN disables event delivery but does not stop Nuxt; the health response exposes only `monitoring: boolean` so Uptime can detect a missed runtime configuration.

### Task 1: Pin the SDK and expose testable Nuxt build/runtime configuration

**Files:**

- Modify: `package.json`
- Modify: `pnpm-lock.yaml`
- Modify: `nuxt.config.ts`
- Modify: `test/unit/config/nuxt-config.test.ts`

**Step 1: Write the failing Nuxt configuration tests**

Extend the test's returned config type and add assertions for:

```ts
expect(config.modules).toContain('@sentry/nuxt/module')
expect(config.runtimeConfig.public).toMatchObject({
  sentryDsn: '',
  sentryEnvironment: 'off',
  sentryRelease: '',
})
expect(config.sourcemap).toBe(false)
expect(config.sentry).toMatchObject({
  enabled: false,
  telemetry: false,
})
```

Add a production-build case that stubs `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`, and `OZERO_RELEASE_ID`, then expects hidden client maps, server maps, and these build settings:

```ts
expect(config.sourcemap).toEqual({ client: 'hidden', server: true })
expect(config.sentry).toMatchObject({
  enabled: true,
  org: 'bml',
  project: 'ozero-nuxt',
  authToken: 'test-build-token',
  release: { name: `${'a'.repeat(40)}-1-1` },
  sourcemaps: {
    disable: false,
    filesToDeleteAfterUpload: ['.output/**/*.map'],
  },
  telemetry: false,
})
```

Run: `pnpm test test/unit/config/nuxt-config.test.ts`

Expected: FAIL because the Sentry module, runtime fields, and source-map configuration do not exist.

**Step 2: Install the exact compatible SDK**

Run: `pnpm add @sentry/nuxt@10.75.2`

Expected: `package.json` and `pnpm-lock.yaml` change; peer dependencies accept Nuxt 4.x and Nitro 2.x/3.x.

**Step 3: Add production-gated module settings**

In `nuxt.config.ts`:

- Add `@sentry/nuxt/module` to `modules`.
- Derive `sentryBuildEnabled` only when all of `NODE_ENV === 'production'`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`, and a valid `OZERO_RELEASE_ID` are present.
- Set `sourcemap` to `{ client: 'hidden', server: true }` only when enabled; otherwise `false`.
- Add top-level `sentry` options using current v10 fields: `enabled`, `org`, `project`, `authToken`, `release.name`, `sourcemaps.disable`, `sourcemaps.filesToDeleteAfterUpload`, and `telemetry: false`.
- Add public runtime fields `sentryDsn`, `sentryEnvironment`, and `sentryRelease`. The release defaults from `OZERO_RELEASE_ID`; DSN/environment default to blank/`off`.
- Never place `SENTRY_AUTH_TOKEN` in `runtimeConfig`.

**Step 4: Run focused tests**

Run: `pnpm test test/unit/config/nuxt-config.test.ts`

Expected: PASS.

**Step 5: Commit**

```bash
git add package.json pnpm-lock.yaml nuxt.config.ts test/unit/config/nuxt-config.test.ts
git commit -m "feat: add Sentry Nuxt build configuration"
```

### Task 2: Build and test the privacy boundary

**Files:**

- Create: `services/monitoring/privacy.ts`
- Create: `test/unit/monitoring/privacy.test.ts`

**Step 1: Write failing sanitizer tests**

Cover all of these cases with synthetic Sentry events:

- Delete `event.user` entirely.
- Keep only request method and sanitized origin/path; remove headers, cookies, body/data, query string, and URL fragments.
- Recursively remove keys matching authorization, cookie, token, secret, password, email, phone, address, customer, order, cart, checkout, and captcha.
- Replace email-shaped strings and sensitive Shopify GIDs with `[Filtered]`.
- Strip query/hash fragments from breadcrumb URLs and messages.
- Preserve safe error type, stack frames, runtime/browser/OS contexts, release, environment, tags, and trace identifiers.
- Drop `AbortError`, cancelled requests, `ResizeObserver loop` noise, extension stack frames, and H3/fetch errors whose confirmed status is 400–499.
- Keep 500-class and unknown exceptions.

Run: `pnpm test test/unit/monitoring/privacy.test.ts`

Expected: FAIL because the helper does not exist.

**Step 2: Implement pure sanitizing/filtering helpers**

Export:

```ts
export function sanitizeMonitoringText(value: string): string
export function shouldDropMonitoringEvent(event: Event, hint?: EventHint): boolean
export function sanitizeMonitoringEvent(event: Event, hint?: EventHint): Event | null
```

Implementation constraints:

- Clone only the event branches being changed; do not mutate arbitrary caller objects.
- Limit recursive traversal depth and collection size so redaction cannot become a new error source.
- Sanitize exception messages, breadcrumb messages/data, extras, and custom contexts while preserving Sentry's `trace`, `runtime`, `browser`, `os`, and `device` context structure.
- Do not add hashes or pseudonymous customer identifiers; omission is the policy.

**Step 3: Run focused tests**

Run: `pnpm test test/unit/monitoring/privacy.test.ts`

Expected: PASS.

**Step 4: Commit**

```bash
git add services/monitoring/privacy.ts test/unit/monitoring/privacy.test.ts
git commit -m "feat: add Sentry privacy filtering"
```

### Task 3: Initialize browser and Nitro monitoring with one tested policy

**Files:**

- Create: `services/monitoring/config.ts`
- Create: `sentry.client.config.ts`
- Create: `sentry.server.config.ts`
- Create: `test/unit/monitoring/config.test.ts`

**Step 1: Write failing option-factory tests**

Test a pure `createSentryRuntimeOptions` factory for client and server:

```ts
expect(options).toMatchObject({
  enabled: true,
  dsn: 'https://public@example.ingest.sentry.io/1',
  environment: 'production',
  release: 'release-id',
  sampleRate: 1,
  tracesSampleRate: 0.05,
  sendDefaultPii: false,
  enableLogs: false,
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
})
expect(options.beforeSend).toBe(sanitizeMonitoringEvent)
expect(options.beforeSendTransaction).toBe(sanitizeMonitoringEvent)
```

Also assert `enabled: false` when the DSN is blank, environment is not exactly `production`, release is blank, or site URL is not exactly `https://ozero.com`.

Run: `pnpm test test/unit/monitoring/config.test.ts`

Expected: FAIL.

**Step 2: Implement the shared option factory**

Use the privacy helper from Task 2. Do not add Replay, profiling, feedback, console-capture, or user-identification integrations. Configure `ignoreErrors` only for the tested low-value browser cancellation/extension signatures.

**Step 3: Add root SDK initializers**

- `sentry.client.config.ts`: call `Sentry.init()` with public `useRuntimeConfig()` values and runtime type `client`.
- `sentry.server.config.ts`: call `Sentry.init()` with `process.env.NUXT_PUBLIC_SENTRY_DSN`, `process.env.NUXT_PUBLIC_SENTRY_ENVIRONMENT`, `process.env.NUXT_PUBLIC_SITE_URL`, and `process.env.OZERO_RELEASE_ID`, runtime type `server`.
- Do not add `NODE_OPTIONS --import`; v10 bundles the root server config into Nitro and starts it before application handlers.

**Step 4: Run focused tests and type checking**

Run: `pnpm test test/unit/monitoring/config.test.ts test/unit/monitoring/privacy.test.ts`

Expected: PASS.

Run: `pnpm typecheck`

Expected: PASS.

**Step 5: Commit**

```bash
git add services/monitoring/config.ts sentry.client.config.ts sentry.server.config.ts test/unit/monitoring/config.test.ts
git commit -m "feat: initialize Sentry monitoring"
```

### Task 4: Capture only critical handled commerce failures

**Files:**

- Create: `utils/monitoring.ts`
- Modify: `composables/useProductPurchase.ts`
- Modify: `composables/useCart.ts`
- Create: `test/unit/monitoring/capture.test.ts`
- Modify: `test/unit/composables/useProductPurchase.test.ts`
- Modify: `test/unit/composables/useCart.checkout.test.ts`

**Step 1: Write failing capture-helper tests**

Mock `@sentry/nuxt` and assert:

- An `Error` is passed to `captureException` unchanged.
- A non-Error becomes `Error('Storefront operation failed')` so arbitrary payload text is not uploaded.
- The only attached metadata is the controlled tags `feature`, `operation`, and `handled: 'true'`.
- No `extra`, `user`, cart ID, product ID, URL, or request payload is attached.

Run: `pnpm test test/unit/monitoring/capture.test.ts`

Expected: FAIL.

**Step 2: Implement the narrow helper**

Export:

```ts
export function captureStorefrontError(
  error: unknown,
  context: {
    feature: 'cart' | 'checkout'
    operation: 'add_to_cart' | 'prepare_checkout'
  },
): void
```

Call `Sentry.captureException(exception, { tags })` and nothing else.

**Step 3: Add failing behavior tests at the two call sites**

- In `useProductPurchase.test.ts`, make `cartStore.addItem` throw; expect one capture tagged `cart/add_to_cart`, while the existing user-facing failure remains unchanged.
- In `useCart.checkout.test.ts`, make checkout preparation throw; expect one capture tagged `checkout/prepare_checkout`, while `proceedToCheckout()` still returns `false` and shows the existing translated error.
- Assert expected `success: false`, disabled checkout, preview mode, and cart-write contention paths do not capture.

Run: `pnpm test test/unit/composables/useProductPurchase.test.ts test/unit/composables/useCart.checkout.test.ts`

Expected: FAIL only for the new capture assertions.

**Step 4: Wire the catch blocks**

- Change only the terminal unexpected `catch` in `addToBag` to `catch (error)` and call `captureStorefrontError`.
- Change only the terminal unexpected `catch` in `proceedToCheckout` to `catch (error)` and call `captureStorefrontError`.
- Do not capture explicit business-state returns or add identifiers.
- Leave `useCheckoutKit` rejection automatic to avoid duplicate events.

**Step 5: Run focused tests**

Run: `pnpm test test/unit/monitoring/capture.test.ts test/unit/composables/useProductPurchase.test.ts test/unit/composables/useCart.checkout.test.ts test/unit/composables/useCheckoutKit.test.ts test/unit/composables/useCheckoutKit.direct.test.ts`

Expected: PASS.

**Step 6: Commit**

```bash
git add utils/monitoring.ts composables/useProductPurchase.ts composables/useCart.ts test/unit/monitoring/capture.test.ts test/unit/composables/useProductPurchase.test.ts test/unit/composables/useCart.checkout.test.ts
git commit -m "feat: report critical commerce failures"
```

### Task 5: Upload private source maps without putting the token in the image

**Files:**

- Modify: `Dockerfile`
- Modify: `.github/workflows/deploy.yml`
- Modify: `scripts/deploy/package.test.mjs`
- Modify: `scripts/deploy/start.test.mjs`
- Modify: `.env.development.example`
- Modify: `.env.production.example`

**Step 1: Write failing deployment-security tests**

Extend deployment tests to assert:

- `Dockerfile` starts with a BuildKit syntax directive and uses `RUN --mount=type=secret,id=sentry_auth_token,required=true` for the production build.
- The Dockerfile has no `ARG SENTRY_AUTH_TOKEN`, `ENV SENTRY_AUTH_TOKEN`, or runtime-stage secret copy.
- The production build receives `OZERO_RELEASE_ID`, `SENTRY_ORG`, and `SENTRY_PROJECT` before `pnpm build`.
- The workflow passes `SENTRY_ORG`/`SENTRY_PROJECT` as non-secret build args and `SENTRY_AUTH_TOKEN` through `docker/build-push-action` `secrets`, never `build-args`.
- `startStorefront` sets `OZERO_RELEASE_ID` before importing Nitro, preserving identical client/server release names.

Run: `pnpm test:deploy`

Expected: FAIL for the new source-map/secret assertions.

**Step 2: Update the Docker build**

- Add `# syntax=docker/dockerfile:1.7`.
- Add builder-only `ARG SENTRY_ORG` and `ARG SENTRY_PROJECT`.
- Make `OZERO_RELEASE_ID=${RELEASE_ID}` available during `pnpm build`.
- Run the Nuxt build with a required BuildKit secret mounted at `/run/secrets/sentry_auth_token`, assigning its content to `SENTRY_AUTH_TOKEN` for that single command only.
- Keep the runtime stage free of the auth token and source maps; the Sentry plugin deletes `.output/**/*.map` after successful upload.

**Step 3: Update GitHub Actions**

Under the `droplet` GitHub environment:

- Use `${{ vars.SENTRY_ORG }}` and `${{ vars.SENTRY_PROJECT }}` as build args.
- Use `${{ secrets.SENTRY_AUTH_TOKEN }}` under `secrets: |` as `sentry_auth_token=...`.
- Keep the existing immutable release ID unchanged.

**Step 4: Document runtime variables in both templates**

Add:

```dotenv
# Public ingest DSN; the build/upload token is CI-only and must never appear here.
NUXT_PUBLIC_SENTRY_DSN=
NUXT_PUBLIC_SENTRY_ENVIRONMENT=off
```

Use `production` rather than `off` in `.env.production.example`. Do not add `SENTRY_AUTH_TOKEN` to either file.

**Step 5: Run deployment tests**

Run: `pnpm test:deploy`

Expected: PASS.

**Step 6: Commit**

```bash
git add Dockerfile .github/workflows/deploy.yml scripts/deploy/package.test.mjs scripts/deploy/start.test.mjs .env.development.example .env.production.example
git commit -m "ci: upload private Sentry source maps"
```

### Task 6: Make health and privacy disclosure verifiable

**Files:**

- Modify: `server/api/health.get.ts`
- Create: `test/unit/server/health.test.ts`
- Modify: `app/pages/policies/privacy.vue`
- Modify: `i18n/locales/en/content.json`
- Modify: `i18n/locales/ja/content.json`
- Modify: `i18n/locales/ko/content.json`
- Modify: `test/unit/pages/support-policy.test.ts`

**Step 1: Write failing health tests**

Test that the endpoint still sends `Cache-Control: no-store`, never returns a DSN, and returns:

```ts
{ status: 'ok', release: 'release-id', monitoring: true }
```

when the production Sentry runtime variables are valid. Assert `monitoring: false` when DSN/environment/site origin/release is missing or wrong.

Run: `pnpm test test/unit/server/health.test.ts`

Expected: FAIL.

**Step 2: Implement health status reuse**

Reuse the same production enablement predicate as the runtime option factory. Return only the boolean, never the DSN or project data.

**Step 3: Write failing policy-page tests**

Extend the existing privacy supplement test to require a Sentry disclosure link and text that says operational error/performance data is processed without account identity, form contents, cookies, or payment data.

Run: `pnpm test test/unit/pages/support-policy.test.ts`

Expected: FAIL.

**Step 4: Add localized disclosure**

Add a `content.sentryPrivacy` object in English, Japanese, and Korean, and render it after the existing Turnstile disclosure. Link to `https://sentry.io/privacy/`. Describe Sentry as essential operational monitoring, not advertising, and state the data exclusions above.

**Step 5: Run focused tests**

Run: `pnpm test test/unit/server/health.test.ts test/unit/pages/support-policy.test.ts`

Expected: PASS.

**Step 6: Commit**

```bash
git add server/api/health.get.ts test/unit/server/health.test.ts app/pages/policies/privacy.vue i18n/locales/en/content.json i18n/locales/ja/content.json i18n/locales/ko/content.json test/unit/pages/support-policy.test.ts
git commit -m "feat: expose and disclose monitoring status"
```

### Task 7: Connect Sentry MCP and configure the existing project

**External state:** Codex MCP config, Sentry `BML / ozero-nuxt`, GitHub `droplet` environment, and the production `runtime.env`/1Panel container settings.

**Step 1: Register the official remote MCP**

Run with explicit approval because it writes outside the repository:

```bash
codex mcp add sentry --url https://mcp.sentry.dev/mcp
codex mcp list
```

Complete Sentry OAuth using the already registered user. If the current Codex session cannot hot-load the server, restart/reload Codex once and resume this exact task.

**Step 2: Inspect before mutating**

Through Sentry MCP, verify:

- the organization display name and slug for `BML`;
- project slug `ozero-nuxt` and platform `Nuxt`/JavaScript;
- the public DSN;
- current teams, owners, alert rules, Uptime monitors, and notification routing;
- that the intended registered-email member has project access.

Do not create a duplicate project.

**Step 3: Create least-privilege build credentials**

Create an organization auth token limited to release/source-map upload capabilities supported by Sentry. Store it only as GitHub environment secret `SENTRY_AUTH_TOKEN`; store verified slugs as GitHub environment variables `SENTRY_ORG` and `SENTRY_PROJECT=ozero-nuxt`.

Add these production runtime values in the existing 1Panel/runtime environment, not in Git:

```dotenv
NUXT_PUBLIC_SENTRY_DSN=<the project public DSN returned by Sentry>
NUXT_PUBLIC_SENTRY_ENVIRONMENT=production
```

The angle-bracket expression above is an external value returned at execution time, not a repository placeholder; never paste the auth token into runtime.env.

**Step 4: Configure issue and metric alerts**

Use MCP write tools if exposed. If MCP is inspect-only for alert management, use the authenticated Sentry UI/API while preserving the same project and values:

- New issue in environment `production` -> email the registered member immediately.
- Regression in environment `production` -> email the registered member immediately.
- Error-event count greater than `5` in `5 minutes` for environment `production` -> critical email; resolve when below threshold.

Avoid Slack/SMS/SNS integrations.

**Step 5: Configure Uptime checks**

Create exactly these production monitors:

| Name | URL | Interval | Assertions |
|---|---|---:|---|
| OZERO API health | `https://ozero.com/api/health` | 1 minute | HTTP 200, JSON `status == "ok"`, `monitoring == true` |
| OZERO homepage | `https://ozero.com/` | 5 minutes | HTTP 200, HTML response |
| OZERO thermal glove PDP | `https://ozero.com/product/ozero-thermal-glove` | 5 minutes | HTTP 200, HTML response |

For each monitor, alert the registered member after two consecutive failures and send a recovery email. Do not follow an off-domain redirect as a success.

**Step 6: Record external identifiers without secrets**

Save organization/project slugs, alert names/IDs, monitor names/IDs, notification recipient description, and rollback instructions in `docs/monitoring.md`. Never record DSN auth tokens or the source-map upload token.

### Task 8: Document, verify, and stage rollout

**Files:**

- Create: `docs/monitoring.md`
- Modify: `README.md`

**Step 1: Write the runbook**

Document:

- architecture and production-only enablement;
- environment-variable ownership (public DSN/runtime vs CI-only token/build);
- privacy/redaction and sampling rules;
- release/source-map flow and how to verify symbolication;
- alert thresholds and exact Uptime URLs;
- test-event procedure for browser, Nitro, and manually handled checkout failure;
- how to mute/resolve an issue, disable event delivery, disable tracing, and remove monitors;
- trial review after 7 days: event volume, false positives, quota consumption, missed failures, and whether to retain/adjust/remove Sentry.

**Step 2: Add the README entry**

Add a concise “错误与可用性监控” section linking to `docs/monitoring.md` and the approved design/plan.

**Step 3: Run the complete local quality gate**

Run:

```bash
pnpm test
pnpm test:deploy
pnpm typecheck
pnpm build:dev
git diff --check
```

Expected: all commands pass. A development build must not attempt a Sentry upload.

**Step 4: Commit documentation**

```bash
git add docs/monitoring.md README.md
git commit -m "docs: add Sentry monitoring runbook"
```

**Step 5: Production rollout and evidence**

After explicit authorization to push/deploy:

1. Trigger the existing `shopify-headless` deployment workflow.
2. Confirm the build log reports source-map artifact upload for the immutable release and does not print the auth token.
3. Confirm the runtime image contains no `.map` files and no `SENTRY_AUTH_TOKEN` environment value.
4. Confirm `https://ozero.com/api/health` returns HTTP 200 with the deployed release and `monitoring: true`.
5. Trigger one labeled browser test error and one labeled Nitro test error through a temporary guarded test path or Sentry's documented verification snippet; remove the temporary trigger in the same rollout.
6. Through MCP, verify both events are in `production`, share the immutable release, contain symbolicated application frames, and contain none of the prohibited PII fields.
7. Verify the new-issue email reaches the Sentry registered mailbox.
8. Confirm all three Uptime monitors are green. Do not deliberately take production down; use Sentry's monitor test/paused-state controls to verify notification routing.

**Step 6: Final repository check**

Run: `git status --short`

Expected: only pre-existing unrelated user files remain untracked/modified; specifically do not add or modify `docs/local-nuxt-captcha-import.md`.

