# Member extras implementation plan

> Execute using superpowers:subagent-driven-development with separate file ownership; tests exercise behavior at API and UI boundaries.

**Goal:** Deliver cross-device history and personal Judge.me reviews in the Shopify member center.
**Architecture:** Private app-owned Shopify customer JSON for history; bound Customer Account session and owned orders for Judge.me review access. Existing cart and coupons remain outside scope.
**Tech stack:** Nuxt 4, TypeScript, Vue 3, Shopify Admin/Customer Account/Storefront APIs, Judge.me, Vitest.
**Spec:** ../specs/2026-09-14-member-extras-design.md

## Global constraints

Preserve pre-existing uncommitted changes. Work in the current feature checkout because the required current account/PDP code includes uncommitted work. Do not commit unrelated work or deploy. Never return upstream credentials/PII or cache member data publicly. Components consume frontend types and emit actions.

## Task 1: Review backend (delegated)

- [x] Add `types/customer-review.ts`, `services/adapters/customer-review.adapter.ts`, `services/judge-me/customer-reviews.ts`, `server/utils/account-reviews/*`, and `/api/shopify/account/reviews` GET/POST routes plus eligible products GET route.
- [x] Test isolation, current email lookup, pagination, statuses, order ownership/payment validation, input validation, duplicate suppression and ambiguous upstream results before implementing.
- [x] Return a documented frontend contract to the coordinating agent; run focused tests and lint. Never submit a real review for verification.

## Task 2: History (coordinator)

- [x] Create history types/adapter and pure operations; test recency, repeated visits, cap, malformed input, remove and clear.
- [x] Define private customer `browsing_history` JSON in the existing Shopify TOML, implement read/write with compareDigest and bounded conflict retries; test rebase and errors.
- [x] Add bound account routes and storefront product resolution; reject untrusted identities and invalid body, no-store responses.
- [x] Add nonblocking PDP tracking composable and history account UI; suppress stale responses across identity changes, preserve existing uncommitted PDP changes.

## Task 3: Reviews UI and completion (coordinator)

- [x] Add account review API/composable/page and presentational review list/form based on Task 1's exact types. Test ownership-related stale state, submission errors and success feedback.
- [x] Add both navigation links and translations; verify responsive UI and private route behavior.
- [x] Run scoped tests/lint, full `pnpm test --maxWorkers=4`, `pnpm build:dev`, `pnpm typecheck`, and `git diff --check`; resolve attributable failures.
- [x] Write `docs/shopify-member-extras.md`, update README, record actual validation and live configuration requirements.

## Progress / decisions

- Preflight: tasks 1 and 2 share no implementation files. Task 3 consumes Task 1's types/routes, and owns navigation/locales/README. No implementation agents share files.
- Review status is published/unpublished/unknown, not a guessed moderation lifecycle. Purchasing eligibility does not set Judge.me verified status.
- Work starts from feature branch `shopify-headless`; preserve its existing uncommitted account, PDP, restock and Judge.me work.
- Task 1 complete: review_backend agent delivered 22 backend tests, independent review approved after changing domain conflicts to 422 and omitting claimed lines from eligibility.
- Task 2 complete: 7 service + 4 route + 3 tracking + 2 list tests pass; schema and TOML validation pass.
- Task 3 UI complete: form/lifecycle tests and Playwright desktop/mobile/Japanese checks pass; refresh preserves draft text. Full suite 221 files/1255 tests passes; final focused rerun 16 tests passes after test typing/label cleanup.
- Ruling: retain current checkout's unrelated SizeChart/useMerchantRequests type diagnostics and existing commerce message audit findings; both are documented rather than changing unrelated active work.
- Final `pnpm build:dev` completed successfully after all code changes. No deployment or real customer/review writes were performed; HTTPS cross-device acceptance remains a release check.
