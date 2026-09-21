# 17TRACK Shopify Sync Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task in the current session. The user explicitly requested planning followed by execution.

**Goal:** Automatically subscribe Shopify shipments to 17TRACK and write reliable shipment events back to their current Shopify fulfillment.

**Architecture:** Signed webhook routes enqueue encrypted durable work. A single Node worker re-reads both providers, registers missing numbers, aggregates multi-parcel progress and reconciles uncertain Shopify mutations before retry. Existing storefront tracking stays intact.

**Tech Stack:** Nuxt 4/Nitro, TypeScript, node:crypto/fs, existing Shopify Admin GraphQL client and 17TRACK v2.4 transport, Vitest.

**Spec:** [Tracking synchronization design](../specs/2026-09-21-tracking-sync-design.md)

## Global constraints

- Disabled by default; single process and durable `.data` storage required.
- Keys stay in private runtime config; no raw webhook bodies or contact details in logs/state.
- Register only authoritative Shopify numbers. Test rollout uses an explicit fulfillment allowlist.
- Existing uncommitted README/email documentation edits must be preserved.
- No dependency additions, unrelated refactors, automatic deployment or arbitrary live order mutation.

## Review focus

- An API timeout after Shopify accepts an event must not create another event on recovery.
- One delivered number must not mark a multi-number fulfillment delivered.
- Old/cross-carrier/unmatched callbacks must not select the wrong fulfillment.
- Registration callbacks can arrive before registration processing completes.
- Replaced/cancelled shipments and missing timestamps must not receive stale writes.

## Task 1: Normalization, configuration and durable state

Files: `services/adapters/seventeen-track-sync.adapter.ts`, `server/utils/tracking-sync/{contracts,config,store}.ts`, `test/unit/server/tracking-sync-core.test.ts`.

- [x] Write tests with literal expected statuses, timestamps, invalid configuration, encrypted restart recovery and atomic serialized updates. Run them and record RED.
- [x] Implement `parseTrackingSignal(raw): {number,carrier}` and `trackingObservation(raw): Observation | null` in the adapter; allowlist provider fields and parse timezone-qualified timestamps only.
- [x] Implement `resolveTrackingSyncConfig` with disabled default and explicit rollout boundaries.
- [x] Implement `createTrackingSyncStore(directory,secret)` exposing `get`, `put`, `list`, `remove`, `update`; use hashed filenames, authenticated encryption, fsync/rename and serialized record updates.
- [x] Run focused core tests and record GREEN.

## Task 2: Shopify gateway and synchronization worker

Files: `server/utils/tracking-sync/{shopify,service,scheduler}.ts`, shared 17TRACK transport/runtime, `test/unit/server/tracking-sync-service.test.ts`.

- [x] Write failing tests for successful registration-to-event flow; carrier ambiguity; missing parameters; old timestamps; multi-number delivery; changed tracking; cancellation; retry/restart and accepted-but-timed-out mutation.
- [x] Implement gateway reads for a complete fulfillment and paginated event-marker lookup, recent order discovery, and `fulfillmentEventCreate`. Validate GraphQL documents with Shopify tooling.
- [x] Implement durable fulfillment jobs and minimal number/carrier signals. Worker re-reads Shopify, queries/registers 17TRACK, persists outgoing intent, checks existing events and writes supported milestones.
- [x] Implement periodic discovery with overlap/checkpoint, sequential bounded draining, provider refresh and backoff. Use a shared provider client to retain one rate gate per API key.
- [x] Run focused tests and record GREEN.

## Task 3: HTTP boundaries and runtime wiring

Files: `server/utils/tracking-sync/{webhook,runtime}.ts`, `server/api/webhooks/seventeen-track.post.ts`, `server/api/shopify/webhooks/tracking.post.ts`, `server/plugins/tracking-sync.ts`, `test/unit/server/tracking-sync-routes.test.ts`, `nuxt.config.ts`, `.env*.example`, `shopify/newsletter/shopify.app.toml`, `scripts/deploy/start.mjs`.

- [x] Write HTTP tests for bad/missing signatures, disabled mode, shop/topic validation, oversized/malformed bodies, durable-save failure and duplicate enqueue.
- [x] Implement raw-body signature verification (17TRACK SHA256 body + slash + key; Shopify HMAC-SHA256), bounded body reads, sanitized errors and durable 200 acknowledgments.
- [x] Wire startup/recovery and graceful stop. Add private config, feature gate, test allowlist, persistent path, Shopify permission and dedicated fulfillment webhook subscription.
- [x] Run route and deployment tests, validate Shopify app configuration where CLI is available.

## Task 4: Operations, review and verification

Files: `docs/seventeen-track.md`, `README.md`, this plan.

- [x] Document enablement, exact URLs, test-first activation, discovery start, retries, uncertain writes, retention, backup and rollback.
- [x] Run focused tracking tests, full `pnpm test --reporter=minimal --silent=passed-only --maxWorkers=4`, `pnpm typecheck`, changed-file ESLint, `pnpm test:deploy`, and `pnpm build:dev`.
- [x] Obtain a fresh read-only code review while completing remaining validation; fix important findings with regression tests.
- [x] Record command results, current live-activation prerequisites and any limitations. Do not claim deployed/live synchronization without evidence.

## Execution record

- Planning: existing Shopify fulfillment webhooks currently reconcile account requests only; 17TRACK reads currently happen on authorized detail requests. App has read_fulfillments but no write_fulfillments.
- Ruling: execute in place and leave changes uncommitted, preserving the user's working tree; the user requested implementation, not a branch/commit workflow.
- Ruling: use authenticated file persistence consistent with the current single-process deployment rather than introducing another database or cloud service.

### Verification and review record

- Core RED: module absent, then 5 initial core behavior tests passed; worker/gateway/routes/scheduler each had a failing pre-implementation run and then passed.
- Independent review found terminal-job queue starvation, delayed multi-parcel equal-time delivery loss, official transit-stage mismatch, and explicit Shopify throttle misclassification. Added eight failing regression cases, fixed all four findings plus unmatched-signal starvation, and verified 27 focused tests including the shared Admin client.
- Final full unit run: 283 files / 1,923 tests passed, exit 0.
- Final typecheck: exit 0. Changed-code/test ESLint: exit 0. Deployment tests: 14 Node tests passed; 37 Python tests OK with 3 platform skips.
- Four GraphQL documents passed bundled local Shopify schema validation (bundle is 2026-04; operations were also checked against the official 2026-07 reference). Automatic review initially rejected the tool because of possible source telemetry. Inspection proved local schema use and documented opt-out; validation then ran with OPT_OUT_INSTRUMENTATION=true and no source upload.
- `shopify app config validate --json` passed on retry with valid=true and issues=[]. The initial attempt had a transient socket hang up. No app config was deployed and no permissions were changed remotely.
- Build: pnpm build:dev passed (exit 0), with the documented process-only NUXT_PUBLIC_SITE_URL=https://ozero.com override. Build emitted dependency sourcemap/deprecation and existing large-chunk warnings.
- User designated test order #1008. Read-only live verification found one active 4PX fulfillment; its number is already registered with carrier 190094, but 17TRACK returns NotFound with no event timestamp. The installed Shopify app lacks write_fulfillments. Live write acceptance remains pending permission grant and real carrier data. No real order mutations, production environment changes or automatic historical import were performed.
- Ruling: ambiguous accepted/timeout outcomes remain on a durable reconciliation hold until a matching Shopify marker is visible; absence alone does not justify retrying a possibly accepted mutation. Explicit pre-execution errors and userErrors retry automatically.