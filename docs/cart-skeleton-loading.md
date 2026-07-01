# Cart Skeleton Loading

`/cart` uses a hybrid skeleton model:

- First entry shows a page-level skeleton while the cart restores local items and completes the first shipping, recommendations, and reconciliation requests.
- Empty carts exit the page skeleton immediately after local storage hydration, then show the normal empty state.
- After the first initialization, async work stays local to the affected region. Shipping can show a compact skeleton in the summary column, and recommendations can show a compact product-grid skeleton without hiding cart line items or the summary.

## Implementation

- `components/cart/CartPageSkeleton.vue` mirrors the My Bag layout with the existing `SkeletonBlock` primitive.
- `app/pages/cart.vue` owns `initializing` because this is route-level behavior, not cart business state.
- `app/pages/cart.vue` owns `shippingLoading` for the narrow free-shipping region.
- `useCart().recommendationsLoading` drives the recommendations skeleton.

The cart store remains the source of cart items. The skeleton does not change the data flow:

```text
app/pages/cart.vue -> useCart() -> services/api -> services/adapters -> types -> components
```

## Behavior Contract

- Do not show the empty state until local storage hydration has had a chance to run.
- Do not replace visible cart items with a full-page skeleton after initialization completes.
- Keep skeletons layout-shaped rather than text-only so the cart page does not jump between loading and loaded states.
- Use `SkeletonBlock` for new placeholders instead of introducing a new animation dependency.

## Verification

Targeted page test:

```bash
pnpm test test/unit/pages/cart-page.test.ts
```

Build-level gate:

```bash
pnpm build:dev
```
