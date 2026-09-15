# Back-in-stock Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development for isolated tasks and integrated review. User approved the design and implementation in this session.

**Goal:** Implement member-only variant reminders end to end with Shopify persistence and Resend delivery.

**Architecture:** Private Shopify records are the durable source of truth. A single Node process handles authenticated subscription operations, durable webhook events, scheduled reconciliation and idempotent mail attempts. Frontend consumes stable models.

**Tech Stack:** Nuxt 4, Vue 3, TypeScript, Nuxt UI, Shopify Admin/Storefront GraphQL 2026-07, Resend REST, Vitest.

**Spec:** `docs/superpowers/specs/2026-09-14-back-in-stock-design.md`

## Global constraints
- Preserve all unrelated dirty workspace changes; no commits or live writes during implementation.
- Only authenticated subscriptions; never mutate marketing consent; 90-day lifetime; once per generation.
- Shopify persistence only; one Node writer; 30-second coalescing; 2-hour reconciliation.
- Native fetch, adapters, NuxtImg, localized UI. Private send/config switches default disabled.
- Shared interfaces are `types/restock.ts` and `server/utils/restock/contracts.ts`.

## Task 1: Shopify persistence and catalog gateway
Owned files: `server/utils/restock/shopify.ts`, `services/adapters/restock.adapter.ts`, corresponding unit tests; restock definitions in `shopify/newsletter/shopify.app.toml`.
- [x] Write failing tests for private record roundtrip, paginated/filter-safe queries, malformed upstream data and variant market availability.
- [x] Implement `createRestockStore(admin): RestockStore` and `createRestockGateway(admin, storefront, siteUrl): RestockGateway`; storefront signature supplied by existing client. Export the signature explicitly for integration.
- [x] Inspect/validate all GraphQL operations against official schemas; configure private TOML definition first, upsert writes, then get/list reads. Do not release app.
- [x] Run focused tests and report contracts/validation.

## Task 2: Business service and mail
Owned files: `server/utils/restock/service.ts`, `server/utils/restock/mail.ts`, corresponding tests.
- [x] Test actual service with in-memory durable-store double: duplicate subscribe, owner authorization, consent independence, cancellation, generation isolation, expiry, restart, immutable retry, uncertain outcomes, receipt order and no mail after cancellation.
- [x] Implement `createRestockService({store,gateway,mail,now?,newId?,sendingEnabled,siteUrl}): RestockService`, use single-process shared lock for subscribe/cancel/reconcile/retry/receipt.
- [x] Implement `createRestockMail({apiKey,from}, fetcher?)`, `buildRestockMessage(subscription,email,siteUrl)` using stable delivery tags and safe errors. Preserve existing mail call sites.
- [x] Verify failures before implementation, then passing focused tests.

## Task 3: Frontend member flow
Owned files: purchase composable/action, new reminder composable/API service/modal/account page, locale restock files and locale config if needed, related tests. No shared public type edits without coordination.
- [x] Test required selection, sold-out action, login return, session changes, duplicate/busy behavior and real API error UI.
- [x] Implement `GET/POST /api/shopify/restock` and `POST /api/shopify/restock/cancel` clients. GET returns RestockListResult; POST body RestockSubscribeInput returns `{subscription}`; cancel body `{id}` returns `{ok:true}`. Session-bound requests, no client email/customer ID.
- [x] Implement private config discovery `GET /api/shopify/restock/config` returns `{enabled:boolean}`; only enable CTA when configured. Preserve mock sold-out behavior.
- [x] Mount one modal at PDP page, share desktop/mobile action. Account page `/account/restock`; mail/PDP query `variant` is the Shopify GID and selects real matching variant safely. Login return does not auto-subscribe.
- [x] Localize en/ja/ko to fit current app, verify focused tests.

## Task 4: Runtime, secure routes and scheduler
Root-owned files: `server/utils/restock/runtime.ts`, `scheduler.ts`, `webhook.ts`, `server/plugins/restock.ts`, restock API routes, config/env examples and tests.
- [x] Test signed raw-body webhooks, invalid origins/sessions, durable event ACK, coalescing, idle skip, startup recovery and two-hour sweep.
- [x] Wire singleton store/gateway/service and one due-time scheduler; safe failure backoff and shutdown cleanup.
- [x] Persist Shopify inventory/product/customer events and Resend delivery events before waking worker. Feature/send toggles default false.
- [x] Add 90-day expiry and permissions/config validation guards. No outbound mail during tests/build.

## Task 5: Integration, review and documentation
- [x] Review implementation against spec and fix cross-layer mismatches; independent final review.
- [x] Run focused tests, full `pnpm test`, typecheck, changed-file lint and `pnpm build:dev`.
- [x] Document configuration, Shopify definition and webhook activation, verified Resend sender, process constraint, retry ambiguity, recovery and test evidence in `docs/back-in-stock.md`; update README, sold-out-state, pdp-todo.

## Progress / decisions
- Contracts established before dispatch; tasks 1/2/3 share contracts only, root owns runtime integration.
- Work in existing checkout to retain user's active changes; no worktree copying/stashing and no blanket staging.
- Plan approval is already explicit; execute without further ceremony. External activation remains documented until concrete configuration and test identities are available.

## Final verification — 2026-09-14

以下为初次代码验收记录；随后用户明确授权的 Shopify 配置发布结果见文末。

- Full suite: `node node_modules/vitest/vitest.mjs run` (the executable behind `pnpm test`) passed **211 files / 1212 tests**, 46.60 seconds, final run at 15:38 local time. An earlier concurrent build/test run timed out during Nuxt mounting; wrapper cleanup was added, then the complete suite passed running alone.
- Changed restock backend, adapter, frontend and test files passed ESLint. Restock locale keys match in en/ja/ko; current public markets remain en/US and ja/JP.
- Independent backend review caught startup recovery spinning on an overdue sweep; regression reproduced before fixing scheduler backoff. Independent frontend review verified stale-account response isolation, same-account refresh during mutations, explicit login-return intent, renewal and error/status behavior. Final scoped reviews found no remaining material issues.
- Admin and Storefront GraphQL operations passed Shopify 2026-07 schema validation. Shopify CLI app config validation requires login and did not complete; no application configuration was released.
- Standard development build compiled client and SSR successfully, then failed to unlink a Windows-locked native binary in existing `.output`. The full development-config build subsequently passed using dedicated `.data/restock-validation/nuxt-build` and `.data/restock-validation/output` directories. No running service or active-build pointer was changed.
- Whole-project typecheck was run and remains unsuccessful because of errors in `components/help/SizeChart.vue:14` (`aria-label` button prop) and `composables/useMerchantRequests.ts:28` (generic fetch return type). No restock type errors were reported. These other modules were left untouched.
- Global i18n checker still reports unrelated checkoutKit empty strings and Japanese resultCount plural issues; restock locale parity passed.
- README, `docs/back-in-stock.md`, historical PDP docs, private environment examples and Git ignore exceptions were updated. No live email, inventory/customer write, Shopify release, commit or production deployment was performed. Activation and real recipient verification remain the deployment steps documented in the runbook.

## Authorized Shopify configuration release — 2026-09-14

- User explicitly requested publishing the Shopify configuration. CLI validation passed, then remote version creation rejected reserved custom field `id`; changed TOML and adapter to `record_id`, preserving the public/domain model `id`.
- Updated regression failed before the fix; adapter and Shopify storage suites then passed 13/13 tests, with changed-file ESLint clean. No previously released restock definition or business data required migration.
- Created and released `ozero-restock-20260914` (version ID `1127604879361`) for the existing OZERO app using the formal `shopify.app.toml` and `--allow-updates`. Read-only version listing confirmed **active**; `ozero-account-20260910` is now inactive.
- No Nuxt deployment, reminder activation, Resend send, or inventory/customer mutation was performed. Installation-scope and live delivery verification remain pending. The preceding full-build artifact predates the `record_id` fix; deploy from the current source for activation.
