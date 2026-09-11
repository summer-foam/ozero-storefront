# Tarbo Runtime Cleanup Implementation Plan

> Execute in the current session using the executing-plans workflow. The user approved the scope with `begin`.

**Goal:** Remove the Tarbo runtime from `shopify-headless` while preserving Shopify behavior and existing uncommitted work.

**Architecture:** Shopify remains the live commerce backend. Keep explicit local catalog/cart/review preview fixtures, separate them from API services, and remove their remote branches. Retain legacy URL redirects and retired payment responses.

**Tech Stack:** Nuxt 4, Vue, TypeScript, Vitest, MSW, pnpm.

**Spec:** User-approved scope in this conversation: remove the Tarbo call chain/configuration, retain historical API documentation, update docs/README, run tests and development build.

## Constraints

- Work on the current branch and preserve existing modifications.
- Never print local environment secrets or contact external customers.
- Keep Shopify, Judge.me, contact mail, legacy redirects and retired payment protections.
- Local preview fixtures must never call a legacy backend.

## Tasks

- [x] Remove `server/api/tarbo/[...path].ts`, `server/utils/tarbo-proxy.ts`, old API client/auth/member/order/product/blog/analytics services, and obsolete auth/account consumers.
- [x] Move catalog/cart/search/review fixture services into `services/mock/`; remove network branches and update imports/auto-imports and tests.
- [x] Remove the local legacy account API and cookie auth flow; use the existing Shopify login and account pages.
- [x] Remove Tarbo runtime config and environment examples; preserve the analytics browser event bus.
- [x] Remove obsolete Tarbo contract tests and default MSW handlers while retaining strict MSW interception for current HTTP services.
- [x] Update README and add `docs/tarbo-runtime-cleanup.md` describing the runtime boundary and retained historical material.
- [x] Run `pnpm test`, `pnpm build:dev`, inspect remaining references and the diff, and record actual validation results.
