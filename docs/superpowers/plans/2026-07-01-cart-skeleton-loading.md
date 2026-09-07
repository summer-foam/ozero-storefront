# Cart Skeleton Loading Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a hybrid skeleton loading experience to `/cart` so first entry avoids empty-state flicker while later local async work keeps stable cart content visible.

**Architecture:** The page owns first-load orchestration because the loading behavior is route-level, not cart business logic. A dedicated `CartPageSkeleton` mirrors the current My Bag layout using the existing `SkeletonBlock` primitive; local skeletons remain inline for narrow async regions such as shipping and recommendations.

**Tech Stack:** Nuxt 4, Vue 3, Pinia, Nuxt UI `USkeleton` via `SkeletonBlock`, Vitest with `@vue/test-utils`.

---

### Task 1: Lock Page Loading Behavior With Tests

**Files:**
- Modify: `test/unit/pages/cart-page.test.ts`

- [ ] **Step 1: Add a failing test for first-load skeleton**

Add a test that mounts `/cart` with one persisted cart item and asserts the page initially exposes a `role="status"` loading region before promises flush.

- [ ] **Step 2: Add assertions for post-initialization states**

Extend the existing cart and empty-cart tests to assert the loading status is gone after initialization.

- [ ] **Step 3: Run the page test**

Run: `pnpm test test/unit/pages/cart-page.test.ts`

Expected before implementation: the new first-load skeleton test fails because no cart skeleton status exists.

### Task 2: Add Cart Page Skeleton UI

**Files:**
- Create: `components/cart/CartPageSkeleton.vue`
- Modify: `app/pages/cart.vue`

- [ ] **Step 1: Create `CartPageSkeleton.vue`**

Build a pure layout placeholder with a screen-reader status, title skeleton, shopping action skeleton, left item-list skeleton, and right summary skeleton. Use `SkeletonBlock` only; do not introduce a new dependency.

- [ ] **Step 2: Wire first-load state in `/cart`**

Add an `initializing` ref. During `onMounted`, hydrate the cart, end immediately for an empty cart, and for a non-empty cart await shipping, recommendations, and reconciliation inside `try/finally` before clearing `initializing`.

- [ ] **Step 3: Verify the page test passes**

Run: `pnpm test test/unit/pages/cart-page.test.ts`

Expected after implementation: all cart page tests pass.

### Task 3: Add Local Skeletons for Narrow Async Regions

**Files:**
- Modify: `app/pages/cart.vue`

- [ ] **Step 1: Add shipping-region loading state**

Wrap `cart.loadShipping()` with a page-local `shippingLoading` ref and render a small `SkeletonBlock` before `CartFreeShipBar` while it is true.

- [ ] **Step 2: Add recommendations skeleton**

Render a compact recommendation grid skeleton when `cart.recommendationsLoading.value` is true, then render `CartRecommendations` when real recommendations exist.

- [ ] **Step 3: Keep content stable after first initialization**

Ensure these local skeletons only replace their own region and do not hide `CartLineItem` or `CartSummary`.

### Task 4: Document and Verify

**Files:**
- Create: `docs/cart-skeleton-loading.md`
- Modify: `README.md`

- [ ] **Step 1: Document behavior**

Write a short doc explaining the hybrid loading model, states, and verification commands.

- [ ] **Step 2: Link the doc from README cart component notes**

Update the `components/cart` README section with the new doc link.

- [ ] **Step 3: Run final verification**

Run: `pnpm test test/unit/pages/cart-page.test.ts`, `pnpm test`, and `pnpm build:dev`.

Expected: tests and development build complete successfully. If the pnpm wrapper blocks scripts, use the project-local Vitest/Nuxt binaries and report that fallback clearly.
