# PDP Mobile Sticky Purchase — Design

**Date:** 2026-06-23
**Status:** Approved

## Goal

On the Product Detail Page (PDP) **mobile** layout, match the lululemon reference:

1. **Product title + price + rating** render **above** the gallery (today they live inside
   `ProductPurchasePanel`, which renders *below* the gallery on mobile).
2. The **Add to Bag** button is **fixed to the bottom of the viewport** on mobile, staying pinned
   as the user scrolls.

Desktop is unchanged: the two-column grid (`gallery | panel`) with the title/price/rating and the
Add-to-Bag button inside the sticky right panel.

## Constraints

- Mobile-only change. Desktop layout and behaviour stay byte-for-byte equivalent.
- No duplicated cart/variant logic — single source of truth.
- SSR-safe: responsive show/hide via CSS only (`md:hidden` / `hidden md:block`), no JS media
  queries, so no hydration mismatch or layout shift.
- Follow CLAUDE.md data flow: `page → composable → components`. Global state stays in stores;
  page-local selection state stays page-local (in a composable instance).

## The core problem

The gallery sits *between* the new title/price position (above) and the color/size selectors
(below). Both the mobile header's **price** and the bottom bar's **button state** depend on the
selected color/size — selection state that today is trapped inside `ProductPurchasePanel`. That
state must be shared across three siblings: mobile header, panel, sticky bar.

## Approach (chosen): lift selection state into a composable

Extract the panel's selection + cart logic into `useProductPurchase(product)`. The page instantiates
it once and:

- renders a **mobile header** (`md:hidden`) above the gallery using the controller's `priceLabel`,
- passes the controller into `ProductPurchasePanel` for the selectors + desktop title/button,
- renders a **mobile sticky bar** (`fixed bottom-0 md:hidden`) using the controller's
  `canAdd` / `addLabel` / `addToBag`.

The controller is returned as a `reactive()` object so it can be passed as a single prop and its
members (refs/computeds) auto-unwrap in templates, including two-way `v-model` on the selectors.

Rejected alternatives:
- **Vue `<Teleport>`** — keeps state in the panel but relies on SSR teleport across a source that
  renders after its target; fragile to debug.
- **Duplicate logic per component** — violates single-source-of-truth.

## File structure

| File | Responsibility |
|---|---|
| `composables/useProductPurchase.ts` (new) | Selection state (color/size/qty), derived price label, availability, add-to-bag. The single source of truth. |
| `components/product/ProductPurchasePanel.vue` (modify) | Desktop title/price/rating (`hidden md:block`), selectors (always), desktop Add-to-Bag button (`md:flex`). Consumes the controller; no own logic. |
| `app/pages/product/[slug].vue` (modify) | Instantiates the controller; renders mobile header above gallery, the grid, and the mobile sticky bar; adds bottom padding so content clears the bar. |

## Controller interface

```ts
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

export function useProductPurchase(
  product: MaybeRefOrGetter<ProductDetail | null | undefined>
): ProductPurchase
```

Behaviour is moved verbatim from the current panel: `selectedColor` defaults to the first color,
`selectedSize` starts empty, `quantity` starts at 1; all three reset when `product.id` changes.
`addLabel` returns `'Please select a size'` / `'Sold Out'` / `'Add to Bag'`. The composable is
null-tolerant (PDP renders under `v-if="product"`, but the composable runs unconditionally).

## Verification

Per project convention (CLAUDE.md / testing-roadmap), unit tests cover only the pure adapter/util
layer; this is Vue/Pinia glue mirroring existing untested panel logic, so the build is the gate:

- `pnpm build:dev` passes.
- Manual responsive check: at <768px, title/price/rating sit above the gallery and the Add-to-Bag
  bar is pinned to the bottom and scrolls-through; at ≥768px the layout is identical to before.
