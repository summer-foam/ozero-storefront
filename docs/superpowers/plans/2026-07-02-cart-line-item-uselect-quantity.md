# Cart Line Item USelect Quantity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the shared cart line item native quantity selector with Nuxt UI `USelect`.

**Architecture:** `CartLineItem.vue` remains the single quantity UI source for both `/cart` and `CartDrawer`. It exposes the same `updateQuantity` event contract, while converting `USelect` values back to numeric quantities before emitting.

**Tech Stack:** Nuxt 4, Vue 3, `@nuxt/ui` `USelect`, Vitest, `@vue/test-utils`.

---

### Task 1: Update Component Test Contract

**Files:**
- Modify: `test/unit/components/cart/CartLineItem.test.ts`

- [ ] **Step 1: Stub `USelect` with model and items support**

Use a test stub that renders a native select internally, accepts `modelValue`, `items`, and `valueKey`, and emits `update:modelValue` on change.

- [ ] **Step 2: Assert capped quantity items**

Verify the quantity selector receives values `1..maxQuantity`.

- [ ] **Step 3: Assert numeric update event**

Trigger the stubbed selector and verify `CartLineItem` emits `updateQuantity` with `[skuId, number]`.

### Task 2: Replace Native Select

**Files:**
- Modify: `components/cart/CartLineItem.vue`

- [ ] **Step 1: Replace `<select>` with `USelect`**

Bind `:model-value="item.quantity"`, `:items="quantityItems"`, and `value-key="value"`.

- [ ] **Step 2: Preserve accessibility**

Forward `:aria-label="\`Quantity for ${item.title}\`"` to the `USelect`.

- [ ] **Step 3: Preserve event contract**

Handle `@update:model-value` through a function that emits `updateQuantity` with a numeric value.

### Task 3: Documentation

**Files:**
- Create: `docs/cart-quantity-uselect.md`
- Modify: `README.md`

- [ ] **Step 1: Document the behavior**

Explain that `CartLineItem` uses `USelect` for quantity selection in both the cart page and mini cart drawer.

- [ ] **Step 2: Link the documentation from README**

Add the new doc beside the existing cart component documentation links.

### Task 4: Verification

**Files:**
- Test: `test/unit/components/cart/CartLineItem.test.ts`

- [ ] **Step 1: Run targeted component tests**

Run: `pnpm test test/unit/components/cart/CartLineItem.test.ts`

- [ ] **Step 2: Run the full unit suite if targeted tests pass**

Run: `pnpm test`
