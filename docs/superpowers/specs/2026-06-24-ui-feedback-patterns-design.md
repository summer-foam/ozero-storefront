# UI Feedback Patterns — Design Spec

Date: 2026-06-24
Status: Approved (user said "可以开始")

## Goal

Build four reusable UI-feedback patterns for the OZERO storefront and wire them
into the pages that already fetch data:

1. **Error pages** — distinct 404 / 500 handling in `app/error.vue`.
2. **Loading skeletons** — generic primitive + layout-matched domain wrappers.
3. **Empty states** — one reusable component used across cart/search/list.
4. **Toast notifications** — global toast via a `useNotify` composable over `useToast`.

## Constraints & conventions (honored)

- App source under `app/`; **components live at repo-root `components/`**, auto-imported
  by bare name (`pathPrefix: false`). Shared primitives go in `components/ui/`.
- `@nuxt/ui` v4.8.2. **Requires `<UApp>` at the root** for toasts/overlays — currently missing.
- Text is **inline English** (i18n locale file is essentially empty). Match this; do not
  introduce `$t()` wiring.
- Use `<NuxtImg>` not `<img>`; `@nuxt/ui` components first.
- Leave `TODO` comments at backend-swap / Phase-2 points.
- No direct backend field access; data flows page → composable → adapter → typed props.

## Out of scope

- PLP (`collections/[slug].vue`) and Search (`search/[keyword].vue`) are stubs with no
  data fetching. Leave a `TODO` noting where loading/empty/error states will attach once
  they fetch real data. Do not build out their data layer here.
- i18n migration of strings.

## Architecture / execution

Sequenced into three waves to keep the 4 parallel agents conflict-free.

### Wave 0 — foundation (inline, main thread)
- `app/app.vue`: wrap `<NuxtLayout>` content in `<UApp>` (keep `<NuxtRouteAnnouncer />`).
- `app.config.ts`: add toast defaults under `ui.toast` (or `app.config` toaster settings)
  — top-right position, sensible default duration.

### Wave 1 — 4 parallel agents build primitives (disjoint files)

| Agent | Owns (creates/edits) | Deliverable |
|---|---|---|
| Toast | `composables/useNotify.ts` | Wrapper over `useToast()` exposing `success/error/info/warning(message, opts?)` with consistent color + icon per level. Auto-imported (repo-root `composables/`). Leave a TODO if any backend error-shape mapping is expected later. |
| Error | `app/error.vue`, `components/ui/ErrorState.vue` | Rewrite `error.vue` to `defineProps<{ error: NuxtError }>()`, branch on `error.statusCode`: 404 → not-found copy + links to Home and Search; else → generic error + retry button calling `clearError({ redirect: '/' })` or reload. Render inside `<NuxtLayout>`. Extract presentational `ErrorState.vue` (icon, title, description, actions slot) reused by both branches. |
| Skeleton | `components/ui/SkeletonBlock.vue`, `components/product/ProductDetailSkeleton.vue`, `components/product/ProductCardSkeleton.vue`, `components/sections/ProductGridSkeleton.vue` | `SkeletonBlock` = thin `USkeleton` wrapper (class passthrough). Domain wrappers mirror the real layouts (`ProductCard` aspect-[3/4] image + 2 text lines; `ProductGridSection` grid; PDP gallery+panel two-column) so there is no layout shift on hydration. |
| EmptyState | `components/ui/EmptyState.vue` | Generic: props `icon?`, `title`, `description?`; default slot / `#action` slot for a CTA. Centered, neutral styling consistent with existing inline empties. |

### Wave 2 — retrofit live pages (parallel by page; one owner each)

- **PDP** `app/pages/product/[slug].vue`: destructure `status`/`error` (and keep `data`)
  from the product `useAsyncData`. While `status === 'pending'` render
  `ProductDetailSkeleton`. If resolved but `product` is null →
  `throw createError({ statusCode: 404, statusMessage: 'Product not found' })`
  (so it routes through `error.vue`). Keep existing SEO/schema behavior.
- **Home** `app/pages/index.vue`: surface pending from `useHomePage()` and render
  section skeletons (`ProductGridSkeleton`) for Best Sellers / New Arrivals while loading.
  (Mock layer resolves fast; skeleton still wired for the real-API path. Add TODO.)
- **Cart**: replace the inline "The shopping cart is empty" block in
  `components/cart/CartDrawer.vue` with `<EmptyState>`; wire `useNotify` for
  remove-item feedback. Flesh the `cart.vue` page empty state with `<EmptyState>` too
  (page is currently a stub — keep minimal, just the empty/populated branch shell + TODO
  for full cart UI).

## Error handling

- `error.vue` is the global boundary; pages signal not-found via `createError(404)`.
- Toasts are for transient action feedback (add/remove cart, copy link), not for fatal
  page errors.

## Testing / verification

- `pnpm test` (adapter/util layer) must stay green — these are mostly `.vue` additions so
  no new unit tests required, but run it (pre-commit hook enforces it anyway).
- `pnpm build:dev` must pass (build-level gate).
- Manual: dev server, hit a bad product slug (404), trigger a cart add/remove (toast),
  view empty cart (EmptyState), throttle network to see skeletons.

## Documentation (after implementation)

- Add `docs/ui-feedback-patterns.md` describing each primitive + usage.
- Update `README.md` with a pointer to it.
