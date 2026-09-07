# PDP Mobile Sticky Purchase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the PDP mobile layout, move product title/price/rating above the gallery and pin the Add-to-Bag button to the bottom of the viewport, leaving desktop unchanged.

**Architecture:** Extract the purchase-panel's selection + cart logic into a `useProductPurchase(product)` composable returned as a `reactive()` controller. The page instantiates it once and shares it across three siblings — a mobile header above the gallery, the purchase panel, and a fixed mobile bottom bar — with responsive show/hide done purely in CSS (SSR-safe).

**Tech Stack:** Nuxt 4, Vue 3 `<script setup>`, Pinia (`useCartStore`), Tailwind / @nuxt/ui.

## Global Constraints

- Mobile-only behaviour change; desktop (`md:` and up) layout/behaviour stays equivalent to today.
- No duplicated cart/variant logic — single source of truth in the composable.
- Responsive visibility via CSS classes only (`md:hidden`, `hidden md:block`, `md:flex`); no JS media queries.
- No direct backend field access; reuse existing `utils/variant.ts` and `utils/price.ts`.
- Composables live in the root `composables/` dir (auto-imported); types imported via `~~/...`.
- Quality gate: `pnpm build:dev` must pass. Do not commit unless the user asks.

---

### Task 1: Create the `useProductPurchase` composable

**Files:**
- Create: `composables/useProductPurchase.ts`

**Interfaces:**
- Consumes: `ProductDetail` from `~~/types/product`; `findVariant`, `isVariantAvailable`, `resolvePrice` from `~~/utils/variant`; `formatPriceLabel` from `~~/utils/price`; `useCartStore` (auto-imported).
- Produces: `useProductPurchase(product: MaybeRefOrGetter<ProductDetail | null | undefined>): ProductPurchase`, and the exported `interface ProductPurchase` with members `selectedColor: string`, `selectedSize: string`, `quantity: number`, `priceLabel: string`, `needsColor: boolean`, `needsSize: boolean`, `available: boolean`, `canAdd: boolean`, `addLabel: string`, `addToBag: () => void`.

- [ ] **Step 1: Write the composable**

Create `composables/useProductPurchase.ts`:

```ts
import type { ProductDetail } from '~~/types/product'
import { findVariant, isVariantAvailable, resolvePrice } from '~~/utils/variant'
import { formatPriceLabel } from '~~/utils/price'

export interface ProductPurchase {
  selectedColor: string
  selectedSize: string
  quantity: number
  priceLabel: string
  needsColor: boolean
  needsSize: boolean
  available: boolean
  canAdd: boolean
  addLabel: string
  addToBag: () => void
}

/**
 * Owns PDP purchase selection state and the add-to-bag action. Returned as a
 * `reactive` controller so a single instance can be shared (as one prop) across
 * the mobile header, the purchase panel, and the mobile sticky bar — with refs
 * auto-unwrapping in templates, including two-way `v-model` on the selectors.
 */
export function useProductPurchase(
  product: MaybeRefOrGetter<ProductDetail | null | undefined>,
): ProductPurchase {
  const cartStore = useCartStore()
  const current = computed(() => toValue(product))

  const selectedColor = ref('')
  const selectedSize = ref('')
  const quantity = ref(1)

  function reset() {
    selectedColor.value = current.value?.colors[0]?.id ?? ''
    selectedSize.value = ''
    quantity.value = 1
  }
  reset()
  watch(() => current.value?.id, reset)

  const priceLabel = computed(() => {
    const p = current.value
    if (!p) return ''
    return formatPriceLabel(resolvePrice(p, selectedColor.value, selectedSize.value), p.currency)
  })

  const needsColor = computed(() => (current.value?.colors.length ?? 0) > 0)
  const needsSize = computed(() => (current.value?.sizes.length ?? 0) > 0)

  const available = computed(() => {
    const p = current.value
    if (!p) return false
    return !p.variants.length || isVariantAvailable(p.variants, selectedColor.value, selectedSize.value)
  })

  const canAdd = computed(() =>
    (!needsColor.value || !!selectedColor.value)
    && (!needsSize.value || !!selectedSize.value)
    && available.value,
  )

  const addLabel = computed(() => {
    if (needsSize.value && !selectedSize.value) return 'Please select a size'
    if (!available.value) return 'Sold Out'
    return 'Add to Bag'
  })

  function addToBag() {
    const p = current.value
    if (!p || !canAdd.value) return
    const variant = findVariant(p.variants, selectedColor.value, selectedSize.value)
    const fallbackId = `${p.id}-${selectedColor.value}-${selectedSize.value}`
    const colorName = p.colors.find(c => c.id === selectedColor.value)?.name ?? ''
    const sizeLabel = p.sizes.find(s => s.id === selectedSize.value)?.label ?? ''
    const variantLabel = [colorName, sizeLabel].filter(Boolean).join(' / ')

    cartStore.addItem({
      id: variant?.skuId ?? fallbackId,
      productId: p.id,
      skuId: variant?.skuId ?? fallbackId,
      title: variantLabel ? `${p.title} — ${variantLabel}` : p.title,
      quantity: quantity.value,
      price: resolvePrice(p, selectedColor.value, selectedSize.value),
    })
  }

  return reactive({
    selectedColor,
    selectedSize,
    quantity,
    priceLabel,
    needsColor,
    needsSize,
    available,
    canAdd,
    addLabel,
    addToBag,
  }) as ProductPurchase
}
```

- [ ] **Step 2: Type-check the new file compiles**

Run: `pnpm build:dev`
Expected: build succeeds (no TS errors from `composables/useProductPurchase.ts`). The composable is not yet wired into a component, so behaviour is unchanged.

---

### Task 2: Refactor `ProductPurchasePanel` to consume the controller

**Files:**
- Modify: `components/product/ProductPurchasePanel.vue` (full rewrite of template + script)

**Interfaces:**
- Consumes: `ProductDetail` from `~~/types/product`; `ProductPurchase` from `~~/composables/useProductPurchase`. Props `{ product: ProductDetail; purchase: ProductPurchase }`.
- Produces: a panel that renders desktop title/price/rating (`hidden md:block`), the color/size/quantity selectors (always visible), and the desktop Add-to-Bag button (`md:flex`). No own selection/cart logic.

- [ ] **Step 1: Replace the component**

Overwrite `components/product/ProductPurchasePanel.vue`:

```vue
<template>
  <div class="md:sticky md:top-20">
    <!-- Title / price / rating: desktop only — mobile shows these above the gallery -->
    <div class="hidden md:block">
      <h1 class="text-2xl font-bold leading-tight md:text-3xl">{{ product.title }}</h1>
      <div class="mt-3 flex items-center gap-3">
        <span class="text-lg">{{ purchase.priceLabel }}</span>
        <span v-if="product.rating" class="text-xs text-neutral-500">
          <span class="text-[#FFA300]">★</span> {{ product.rating.average }} · {{ product.rating.count }} reviews
        </span>
      </div>
    </div>

    <div class="space-y-5 md:mt-6">
      <ColorSelector v-if="product.colors.length" v-model="purchase.selectedColor" :colors="product.colors" />
      <SizeSelector v-if="product.sizes.length" v-model="purchase.selectedSize" :sizes="product.sizes" @open-size-guide="onOpenSizeGuide" />
      <div>
        <p class="mb-2 text-xs uppercase tracking-[0.1em] text-neutral-500">Quantity</p>
        <QuantityStepper v-model="purchase.quantity" />
      </div>
    </div>

    <!-- Desktop Add-to-Bag — mobile uses the page's fixed bottom bar -->
    <button
      type="button"
      class="mt-6 hidden h-12 w-full items-center justify-center text-xs font-semibold uppercase tracking-[0.12em] transition-opacity md:flex"
      :class="purchase.canAdd
        ? 'bg-neutral-900 text-white hover:opacity-80'
        : 'cursor-not-allowed bg-[#E2E2E2] text-neutral-500'"
      :disabled="!purchase.canAdd"
      @click="purchase.addToBag"
    >{{ purchase.addLabel }}</button>
  </div>
</template>

<script setup lang="ts">
import type { ProductDetail } from '~~/types/product'
import type { ProductPurchase } from '~~/composables/useProductPurchase'

defineProps<{ product: ProductDetail; purchase: ProductPurchase }>()

function onOpenSizeGuide() {
  // TODO(phase2): hook up size guide modal
}
</script>
```

- [ ] **Step 2: Verify the panel still type-checks (page not yet updated — build will fail on the page's old `<ProductPurchasePanel>` usage missing `:purchase`, which Task 3 fixes)**

Do not build yet; proceed to Task 3 so the page provides the new `:purchase` prop. (Vue props are not statically enforced at build for templates, but completing Task 3 first keeps the app runnable.)

---

### Task 3: Wire the page — mobile header, controller, sticky bar

**Files:**
- Modify: `app/pages/product/[slug].vue` (template only; script gains one line)

**Interfaces:**
- Consumes: `useProductPurchase` (auto-imported), the existing `product` ref.
- Produces: mobile header above the gallery, `:purchase` passed into the panel, and a fixed mobile Add-to-Bag bar.

- [ ] **Step 1: Instantiate the controller in the page script**

In `app/pages/product/[slug].vue`, add after the `related` data line (around line 49):

```ts
const purchase = useProductPurchase(() => product.value)
```

- [ ] **Step 2: Replace the template's outer wrapper, header, grid, and add the sticky bar**

Replace the current template block:

```vue
  <div v-if="product">
    <div class="container py-6">
      <Breadcrumb :items="breadcrumbItems" />
    </div>

    <section class="container pb-12">
      <div class="grid grid-cols-1 gap-8 md:grid-cols-[1.5fr_1fr] md:gap-12">
        <ProductGallery :images="product.images" :alt="product.title" />
        <ProductPurchasePanel :product="product" />
      </div>
    </section>
```

with:

```vue
  <div v-if="product" class="pb-24 md:pb-0">
    <div class="container py-6">
      <Breadcrumb :items="breadcrumbItems" />
    </div>

    <section class="container pb-12">
      <!-- Mobile-only header: title / price / rating above the gallery -->
      <div class="mb-4 md:hidden">
        <h1 class="text-2xl font-bold leading-tight">{{ product.title }}</h1>
        <div class="mt-2 flex items-center gap-3">
          <span class="text-lg">{{ purchase.priceLabel }}</span>
          <span v-if="product.rating" class="text-xs text-neutral-500">
            <span class="text-[#FFA300]">★</span> {{ product.rating.average }} · {{ product.rating.count }} reviews
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-8 md:grid-cols-[1.5fr_1fr] md:gap-12">
        <ProductGallery :images="product.images" :alt="product.title" />
        <ProductPurchasePanel :product="product" :purchase="purchase" />
      </div>
    </section>
```

- [ ] **Step 3: Add the fixed mobile bar as the last child inside the `v-if="product"` wrapper**

Immediately before the closing `</div>` of the `v-if="product"` root (after the `<ProductGridSection ... />` line), add:

```vue
    <!-- Mobile sticky Add-to-Bag bar -->
    <div class="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm md:hidden">
      <button
        type="button"
        class="flex h-12 w-full items-center justify-center text-xs font-semibold uppercase tracking-[0.12em] transition-opacity"
        :class="purchase.canAdd
          ? 'bg-neutral-900 text-white hover:opacity-80'
          : 'cursor-not-allowed bg-[#E2E2E2] text-neutral-500'"
        :disabled="!purchase.canAdd"
        @click="purchase.addToBag"
      >{{ purchase.addLabel }}</button>
    </div>
```

- [ ] **Step 4: Build to verify the whole flow compiles**

Run: `pnpm build:dev`
Expected: build succeeds with no TS/template errors.

- [ ] **Step 5: Manual responsive verification**

Run: `pnpm dev`, open the PDP for a product, and use browser devtools device emulation:
- **<768px (mobile):** title/price/(rating) appear *above* the gallery; color/size/quantity below it; the Add-to-Bag bar is pinned to the bottom of the viewport and stays visible while scrolling; selecting a size flips the bar label from "Please select a size" to "Add to Bag"; tapping it adds to cart; page content clears the bar (no overlap with the last section).
- **≥768px (desktop):** layout is identical to before — two columns, title/price/rating + Add-to-Bag inside the sticky right panel; no bottom bar.

---

## Self-Review

**Spec coverage:**
- Title/price/rating above gallery on mobile → Task 3 Step 2 (mobile header, `md:hidden`) + Task 2 (panel header `hidden md:block`). ✓
- Fixed bottom Add-to-Bag bar, mobile only → Task 3 Step 3 (`fixed bottom-0 md:hidden`). ✓
- Desktop unchanged → panel keeps `md:sticky` header + `md:flex` button; grid unchanged. ✓
- Single source of truth → Task 1 composable; panel and bar both read it. ✓
- SSR-safe responsive → CSS classes only, no JS media query. ✓

**Placeholder scan:** No TBD/TODO except the intentional, pre-existing `onOpenSizeGuide` Phase-2 stub. ✓

**Type consistency:** `ProductPurchase` interface members used in Tasks 2 and 3 (`priceLabel`, `canAdd`, `addLabel`, `addToBag`, `selectedColor`, `selectedSize`, `quantity`) all match Task 1's definition. The composable is passed whole as the `purchase` prop typed `ProductPurchase`. ✓
