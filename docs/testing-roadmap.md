# Testing Roadmap

Tracks what testing exists today, how to extend it, and what's next — so future
work (especially component tests) doesn't have to rediscover the setup.

## Tooling

- **Runner:** Vitest, configured in `vitest.config.ts` via `@nuxt/test-utils`'
  `defineVitestConfig`.
- **Default environment:** `node` (pure functions, no DOM — fastest).
- **Tests live in:** `test/unit/`, mirroring source paths. Use **relative imports**
  (source files only `import type` from `~~/...`, which esbuild strips, so no
  alias resolution is required at runtime).
- **Commands:** `pnpm test` (single run), `pnpm test:watch` (dev watch).
- **Commit gate:** `.claude/hooks/pre-commit-test.mjs` (a Claude Code `PreToolUse`
  hook wired in the gitignored `.claude/settings.local.json`) runs `pnpm test`
  before any Claude `git commit` and blocks the commit on failure. The hook
  script and the wiring are both kept local/untracked, matching the project's
  existing `eslint-on-edit` / `typecheck-on-edit` hooks.

## Done

Lightweight safety net over the pure transformation layer (13 files, 42 tests):

- **Adapters (7):** product, cart, category, checkout, blog, home, search —
  field mapping, fallback chains, defaults, type coercion, array degradation.
- **Utils (6):** price, route, image, guards, schema, seo.

## How to add component / composable tests (the mechanism is already wired)

`@vue/test-utils` and `happy-dom` are already installed. To test a component or
anything needing the Nuxt runtime:

1. Put the test under `test/unit/components/` (or `test/unit/composables/`).
2. Add a docblock at the top of the file to switch that file to the Nuxt env:
   ```ts
   // @vitest-environment nuxt
   ```
3. Use `mountSuspended` / `renderSuspended` from `@nuxt/test-utils/runtime`, or
   `mount` from `@vue/test-utils` for pure components.

No global config change is needed — the environment is opt-in per file.

## Next (by priority)

1. Component tests for high-value UI (ProductCard, CartDrawer, SearchModal).
2. Composable tests (useCart, useSearch, useCurrency).
3. Pinia store tests (cart, ui, visitor).
4. server/api route tests (checkout create, payment status).
5. End-to-end happy path (Home → PLP → PDP → Cart → Checkout) with Playwright.
6. CI integration (run `pnpm test` + `pnpm build:dev` on push).
