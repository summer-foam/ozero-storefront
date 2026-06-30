import type { InjectionKey } from 'vue'
import type { ProductDetail } from '~~/types/product'
import { findVariant, isColorAvailable, isSizeAvailableForColor, isVariantAvailable, resolveOriginalPrice, resolvePrice } from '~~/utils/variant'
import { formatPrice } from '~~/utils/price'

export interface ProductPurchase {
  selectedColor: string
  selectedSize: string
  quantity: number
  priceLabel: string
  /** Formatted strikethrough list price for the current selection, or `''` when
   *  there's no discount (original price absent or not above the selling price). */
  originalPriceLabel: string
  /** Discount badge text, e.g. `-20%`. Empty when there's no discount. */
  discountLabel: string
  /** Whether the current selection is discounted (drives the strikethrough + badge). */
  hasDiscount: boolean
  needsColor: boolean
  needsSize: boolean
  available: boolean
  /** Colour ids that are fully sold out (every size variant unavailable). */
  unavailableColors: string[]
  /** Size ids unavailable for the currently selected colour. */
  unavailableSizes: string[]
  /** Whether the current selection is sold out online (drives the banner). */
  soldOutOnline: boolean
  /** Sold-out state: the Add button becomes a "Notify Me" button. */
  isNotifyMode: boolean
  canAdd: boolean
  /** The Add-to-Bag button is interactive (addable, or in notify mode). Single
   *  source of truth for the button's styling + disabled state, shared by the
   *  desktop panel button and the mobile sticky bar. */
  isActionable: boolean
  addLabel: string
  addToBag: () => void
  notifyMe: () => void
  /** One click handler for both Add-to-Bag buttons: notify when sold out, else add. */
  submit: () => void
}

/** Injection key for sharing the purchase controller from the PDP page down to
 *  the purchase panel (which mutates the selection via `v-model`). */
export const ProductPurchaseKey: InjectionKey<ProductPurchase> = Symbol('product-purchase')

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
    return formatPrice(resolvePrice(p, selectedColor.value, selectedSize.value), p.currency)
  })

  // Strikethrough list price — only when an original price exists AND sits above
  // the live selling price for the current selection.
  const originalPriceLabel = computed(() => {
    const p = current.value
    if (!p) return ''
    const original = resolveOriginalPrice(p, selectedColor.value, selectedSize.value)
    const selling = resolvePrice(p, selectedColor.value, selectedSize.value)
    if (original == null || !(original > selling)) return ''
    return formatPrice(original, p.currency)
  })

  const hasDiscount = computed(() => originalPriceLabel.value !== '')

  // Prefer the variant's own discount percentage; otherwise derive it from the
  // original vs. selling price. Empty when there's no discount.
  const discountLabel = computed(() => {
    const p = current.value
    if (!p || !hasDiscount.value) return ''
    const variant = findVariant(p.variants, selectedColor.value, selectedSize.value)
    const pct = variant?.discountPercentage
    if (pct != null && pct > 0) return `-${Math.round(pct)}%`
    const original = resolveOriginalPrice(p, selectedColor.value, selectedSize.value)
    const selling = resolvePrice(p, selectedColor.value, selectedSize.value)
    if (original == null || !(original > selling)) return ''
    return `-${Math.round((1 - selling / original) * 100)}%`
  })

  const needsColor = computed(() => (current.value?.colors.length ?? 0) > 0)
  const needsSize = computed(() => (current.value?.sizes.length ?? 0) > 0)

  const available = computed(() => {
    const p = current.value
    if (!p) return false
    return !p.variants.length || isVariantAvailable(p.variants, selectedColor.value, selectedSize.value)
  })

  // Colours muted + struck through in the selector (still selectable, so the
  // sold-out banner + "Notify Me" CTA can light up). Mirrors the size selector:
  // once a size is chosen, mute colours with no stock in THAT size; before a
  // size is chosen, only mute fully sold-out colours.
  const unavailableColors = computed(() => {
    const p = current.value
    if (!p) return []
    return p.colors
      .filter(c => selectedSize.value
        ? !isSizeAvailableForColor(p.variants, c.id, selectedSize.value)
        : !isColorAvailable(p.variants, c.id))
      .map(c => c.id)
  })

  // Sizes out of stock for the currently selected colour — recomputes on colour change.
  const unavailableSizes = computed(() => {
    const p = current.value
    if (!p) return []
    return p.sizes.filter(s => !isSizeAvailableForColor(p.variants, selectedColor.value, s.id)).map(s => s.id)
  })

  // Selected colour is fully sold out (no size can rescue the selection).
  const selectedColorSoldOut = computed(() =>
    needsColor.value && !!selectedColor.value && unavailableColors.value.includes(selectedColor.value),
  )

  // Banner: the selected colour is sold out, or a chosen colour+size combo is unavailable.
  const soldOutOnline = computed(() => {
    const p = current.value
    if (!p || !p.variants.length) return false
    return selectedColorSoldOut.value || (!!selectedSize.value && !available.value)
  })

  const canAdd = computed(() =>
    (!needsColor.value || !!selectedColor.value)
    && (!needsSize.value || !!selectedSize.value)
    && available.value,
  )

  // Once sold out, the Add button turns into a (non-functional) "Notify Me" button.
  const isNotifyMode = computed(() =>
    selectedColorSoldOut.value || (!!selectedSize.value && !available.value),
  )

  // Shared interactive state for both Add-to-Bag buttons (panel + sticky bar):
  // addable, or sold out and showing the notify CTA.
  const isActionable = computed(() => canAdd.value || isNotifyMode.value)

  const addLabel = computed(() => {
    if (isNotifyMode.value) return 'Sold Out - Notify Me'
    if (needsSize.value && !selectedSize.value) return 'Please select a size'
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
      title: p.title,
      quantity: quantity.value,
      price: resolvePrice(p, selectedColor.value, selectedSize.value),
      image: p.image,
      variant: variantLabel,
      ...(colorName ? { color: colorName } : {}),
      ...(sizeLabel ? { size: sizeLabel } : {}),
      currency: p.currency,
      originalPrice: resolveOriginalPrice(p, selectedColor.value, selectedSize.value) ?? undefined,
    })
  }

  function notifyMe() {
    // TODO(phase2): open a back-in-stock notify modal / email capture form.
  }

  // One click handler for both Add-to-Bag buttons: notify when sold out, else add.
  function submit() {
    if (isNotifyMode.value) notifyMe()
    else addToBag()
  }

  return reactive({
    selectedColor,
    selectedSize,
    quantity,
    priceLabel,
    originalPriceLabel,
    discountLabel,
    hasDiscount,
    needsColor,
    needsSize,
    available,
    unavailableColors,
    unavailableSizes,
    soldOutOnline,
    isNotifyMode,
    canAdd,
    isActionable,
    addLabel,
    addToBag,
    notifyMe,
    submit,
  }) as ProductPurchase
}
