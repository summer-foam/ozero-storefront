# Collection Filter Animation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add smooth down/up animations for collection filter sections and fade/rotate transitions for plus/minus icons.

**Architecture:** Keep the current `CollectionFilters.vue` API and state model. Add Vue transition wrappers around collapsible bodies and icon swaps, with scoped CSS handling the animation.

**Tech Stack:** Nuxt 4, Vue 3 `<Transition>`, Tailwind utility classes, scoped Vue CSS, Vitest, `@vue/test-utils`.

---

### Task 1: Add RED Component Test

**Files:**
- Create: `test/unit/components/collection/CollectionFilters.test.ts`

- [ ] **Step 1: Write a test that expects transition structure**

The test mounts `CollectionFilters.vue`, verifies the Price and facet buttons expose `aria-expanded`, and expects collapse/icon transition hooks to exist in the rendered HTML.

- [ ] **Step 2: Run test to verify it fails before implementation**

Run: `pnpm test test/unit/components/collection/CollectionFilters.test.ts`

Expected: FAIL because the current component renders direct `v-show` bodies and direct icon swaps.

### Task 2: Implement In-Component Transitions

**Files:**
- Modify: `components/collection/CollectionFilters.vue`

- [ ] **Step 1: Add content transition wrappers**

Wrap Price and facet bodies in `<Transition name="filter-collapse">` and use `v-if` bodies with an inner `.filter-collapse__content` container.

- [ ] **Step 2: Add icon transition wrappers**

Use a fixed `span` wrapper and `<Transition name="filter-icon" mode="out-in">` around plus/minus `Icon` components.

- [ ] **Step 3: Add scoped CSS**

Define `filter-collapse` enter/leave classes using grid row interpolation and opacity. Define `filter-icon` enter/leave classes using opacity and rotate.

- [ ] **Step 4: Run the targeted test**

Run: `pnpm test test/unit/components/collection/CollectionFilters.test.ts`

Expected: PASS.

### Task 3: Document the Feature

**Files:**
- Create: `docs/collection-filter-animation.md`
- Modify: `README.md`

- [ ] **Step 1: Add a short docs page**

Document the animation behavior, scope, and implementation notes.

- [ ] **Step 2: Link the docs from README**

Update the `collection` component bullet to reference the new docs page.

### Task 4: Final Verification

**Files:**
- No file changes.

- [ ] **Step 1: Run all unit tests**

Run: `pnpm test`

Expected: PASS.

- [ ] **Step 2: Run build-level verification**

Run: `pnpm build:dev`

Expected: PASS.
