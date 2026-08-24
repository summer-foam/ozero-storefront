# Testing Roadmap

Tracks what testing exists today, how to extend it, and what's next — so future
work (especially component tests) doesn't have to rediscover the setup.

## Tooling

- **Runner:** Vitest, configured in `vitest.config.ts` via `@nuxt/test-utils`'
  `defineVitestConfig`.
- **Default environment:** `node` (pure functions, no DOM — fastest).
- **HTTP contracts:** `msw/node` starts globally from `test/msw/setup.ts` with
  `onUnhandledRequest: 'error'`. See [`msw-testing.md`](msw-testing.md).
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

Lightweight safety net over the pure transformation layer and high-value
storefront state:

- **Adapters:** product, cart, category, checkout, blog, home, search,
  announcement, spec, analytics — field mapping, fallback chains, defaults,
  type coercion, array degradation.
- **Utils:** price, route, image, guards, schema, seo, collection filters, cart
  totals/free-shipping/quantity clamp.
- **Composable business flows (8 files, 21 tests):** cart totals/coupon flow,
  PDP purchase selection/pricing/sold-out states, currency cookie helpers,
  newsletter dismissal timing, product details navigation, announcement
  rotation/dismissal, collection query/data flow, and homepage data aggregation.
- **Thin pass-through composables:** `useSearch` and `useProduct` remain
  intentionally untested until they own behavior beyond returning API functions.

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
2. Pinia store tests (ui, visitor; cart core flow is covered).
3. server/api route tests (checkout create, payment status).
4. End-to-end happy path (Home → PLP → PDP → Cart → Checkout) with Playwright.
5. CI integration (run `pnpm test` + `pnpm build:dev` on push).
