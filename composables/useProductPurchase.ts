import type { InjectionKey } from 'vue'
import type { ProductDetail } from '~~/types/product'
import { findVariant, isColorAvailable, isSizeAvailable, isSizeAvailableForColor, isVariantAvailable, resolveOriginalPrice, resolvePrice } from '~~/utils/variant'
import { formatPrice } from '~~/utils/price'

export interface ProductPurchase {
  selectedColor: string
  selectedSize: string
  selectedImage: string
  selectedVariantId: string
  quantity: number
  /** UI ceiling: known stock capped by the submission limit; not an inventory estimate. */
  maxQuantity: number
  isSubmitting: boolean
  /** Localized message key; empty when there is no add failure. */
  addError: string
  /** SKU for the selected variant, falling back to the first variant before a size is chosen. */
  skuLabel: string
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
  /** Sold-out state for the purchase action. */
  isNotifyMode: boolean
  canAdd: boolean
  /** The Add-to-Bag button is interactive when the selected SKU is addable. Single
   *  source of truth for the button's styling + disabled state, shared by the
   *  desktop panel button and the mobile sticky bar. */
  isActionable: boolean
  addLabel: string
  /** Selects an exact Shopify variant from a return link. */
  selectVariant: (variantId: string) => boolean
  addToBag: () => Promise<void>
  notifyMe: () => void
  /** Shared desktop/mobile handler; invalid or pending submissions do nothing. */
  submit: () => Promise<void>
}

export interface ProductPurchaseOptions {
  restockEnabled?: MaybeRefOrGetter<boolean>
  onRestock?: (variantId: string) => void | Promise<void>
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
  options: ProductPurchaseOptions = {},
): ProductPurchase {
  const cartStore = useCartStore()
  const market = useStorefrontMarket()
  const useMock = useRuntimeConfig().public.useMock
  const current = computed(() => toValue(product))

  const selectedColor = ref('')
  const selectedSize = ref('')
  const quantity = ref(1)
  const isSubmitting = ref(false)
  const addError = ref('')
  let selectionRevision = 0

  function reset() {
    selectionRevision++
    isSubmitting.value = false
    selectedColor.value = ''
    selectedSize.value = ''
    quantity.value = 1
    addError.value = ''
  }
  reset()
  watch([current, () => market.countryCode.value], reset, { flush: 'sync' })

  watch(selectedColor, color => {
    if (color && selectedSize.value && !findVariant(current.value?.variants ?? [], color, selectedSize.value)) selectedSize.value = ''
  }, { flush: 'sync' })

  function displayVariant(variants: ProductDetail['variants']) {
    const color = selectedColor.value
    const size = selectedSize.value
    return findVariant(variants, color, size)
      ?? (color ? variants.find(item => item.colorId === color) : undefined)
      ?? (size ? variants.find(item => item.sizeId === size) : undefined)
      ?? variants[0]
  }

  const stockQuantity = computed(() => {
    const p = current.value
    if (!p) return undefined
    const variant = displayVariant(p.variants)
    const stock = variant?.maxQuantity
    return stock != null && Number.isFinite(stock) && stock >= 0 ? Math.floor(stock) : undefined
  })

  const maxQuantity = computed(() => Math.max(1, Math.min(stockQuantity.value ?? (useMock ? 10 : 250), 250)))

  watch([quantity, maxQuantity], ([value, max]) => {
    const clamped = Number.isFinite(value) ? Math.min(Math.max(1, Math.floor(value)), max) : 1
    if (value !== clamped) quantity.value = clamped
  }, { immediate: true })

  const priceLabel = computed(() => {
    const p = current.value
    if (!p) return ''
    return formatPrice(resolvePrice(p, selectedColor.value, selectedSize.value), p.currency, { locale: market.language.value })
  })

  const skuLabel = computed(() => {
    const p = current.value
    if (!p) return ''
    return displayVariant(p.variants)?.skuId ?? p.id
  })

  // Strikethrough list price — only when an original price exists AND sits above
  // the live selling price for the current selection.
  const originalPriceLabel = computed(() => {
    const p = current.value
    if (!p) return ''
    const original = resolveOriginalPrice(p, selectedColor.value, selectedSize.value)
    const selling = resolvePrice(p, selectedColor.value, selectedSize.value)
    if (original == null || !(original > selling)) return ''
    return formatPrice(original, p.currency, { locale: market.language.value })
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
    return stockQuantity.value !== 0 && (!p.variants.length || isVariantAvailable(p.variants, selectedColor.value, selectedSize.value))
  })

  // Colours muted + struck through in the selector (still selectable, so the
  // sold-out banner + sold-out CTA can light up). Mirrors the size selector:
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

  // Before colour selection, a size is available if any colour is in stock.
  const unavailableSizes = computed(() => {
    const p = current.value
    if (!p) return []
    return p.sizes.filter(s => needsColor.value && !selectedColor.value
      ? !isSizeAvailable(p.variants, s.id)
      : !isSizeAvailableForColor(p.variants, selectedColor.value, s.id)).map(s => s.id)
  })

  // Selected colour is fully sold out (no size can rescue the selection).
  const selectedColorSoldOut = computed(() =>
    needsColor.value && !!selectedColor.value && unavailableColors.value.includes(selectedColor.value),
  )

  const hasCompleteSelection = computed(() =>
    (!needsColor.value || !!selectedColor.value) && (!needsSize.value || !!selectedSize.value),
  )

  const soldOutOnline = computed(() => {
    const p = current.value
    if (!p || !p.variants.length) return false
    return selectedColorSoldOut.value
      || (needsColor.value && !selectedColor.value && !!selectedSize.value && !isSizeAvailable(p.variants, selectedSize.value))
      || (hasCompleteSelection.value && !available.value)
  })

  const canAdd = computed(() =>
    (!needsColor.value || !!selectedColor.value)
    && (!needsSize.value || !!selectedSize.value)
    && available.value,
  )

  const selectedVariant = computed(() => findVariant(current.value?.variants ?? [], selectedColor.value, selectedSize.value))
  const selectedVariantId = computed(() => selectedVariant.value?.skuId ?? '')
  const selectedImage = computed(() => {
    const p = current.value
    if (needsColor.value && !selectedColor.value) return p?.image || ''
    return selectedVariant.value?.image || p?.colors.find(color => color.id === selectedColor.value)?.image || p?.image || ''
  })

  // Once sold out, the Add button enters the sold-out action mode.
  const isNotifyMode = computed(() =>
    hasCompleteSelection.value && !!selectedVariant.value && !selectedVariant.value.available,
  )

  // Notify Me is intentionally hidden for the mock-first launch, so a sold-out
  // selection must not leave a dead clickable CTA on the page.
  const canNotify = computed(() =>
    !useMock
    && Boolean(toValue(options.restockEnabled ?? false))
    && isNotifyMode.value
    && /^gid:\/\/shopify\/ProductVariant\/\d+$/.test(selectedVariant.value?.skuId ?? ''),
  )
  const isActionable = computed(() => (canAdd.value || canNotify.value) && !isSubmitting.value
    && !cartStore.marketBusy && !(cartStore.syncError && cartStore.cartId) && cartStore.marketReady !== false)

  const addLabel = computed(() => {
    if (isNotifyMode.value) return 'Sold Out'
    if (needsColor.value && !selectedColor.value) return 'Please select a color'
    if (needsSize.value && !selectedSize.value) return 'Please select a size'
    return 'Add to Bag'
  })

  async function addToBag() {
    const p = current.value
    if (!p || !isActionable.value) return
    isSubmitting.value = true
    const revision = selectionRevision
    addError.value = ''
    const variant = findVariant(p.variants, selectedColor.value, selectedSize.value)
    const fallbackId = `${p.id}-${selectedColor.value}-${selectedSize.value}`
    const colorName = p.colors.find(c => c.id === selectedColor.value)?.name ?? ''
    const sizeLabel = p.sizes.find(s => s.id === selectedSize.value)?.label ?? ''
    const variantLabel = [colorName, sizeLabel].filter(Boolean).join(' / ')

    try {
      const result = await cartStore.addItem({
        id: variant?.skuId ?? fallbackId,
        productId: p.id,
        skuId: variant?.skuId ?? fallbackId,
        title: p.title,
        quantity: Number.isFinite(quantity.value) ? Math.min(Math.max(1, Math.floor(quantity.value)), maxQuantity.value) : 1,
        price: resolvePrice(p, selectedColor.value, selectedSize.value),
        image: selectedImage.value,
        variant: variantLabel,
        ...(colorName ? { color: colorName } : {}),
        ...(sizeLabel ? { size: sizeLabel } : {}),
        currency: p.currency,
        originalPrice: resolveOriginalPrice(p, selectedColor.value, selectedSize.value) ?? undefined,
        ...(stockQuantity.value != null ? { maxQuantity: stockQuantity.value } : {}),
      })
      if (!result.success && selectionRevision === revision) addError.value = 'commerce.product.addFailed'
    } catch {
      if (selectionRevision === revision) addError.value = 'commerce.product.addFailed'
    } finally {
      if (selectionRevision === revision) isSubmitting.value = false
    }
  }

  function notifyMe() {
    if (!canNotify.value || !selectedVariant.value) return
    return options.onRestock?.(selectedVariant.value.skuId)
  }

  // One click handler for both purchase buttons. Sold-out selections are
  // disabled until a purchasable variant is selected.
  async function submit() {
    if (isNotifyMode.value) {
      await notifyMe()
      return
    }
    await addToBag()
  }

  function selectVariant(variantId: string): boolean {
    if (useMock || !/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(variantId)) return false
    const variant = current.value?.variants.find(item => item.skuId === variantId)
    if (!variant) return false
    selectedColor.value = variant.colorId
    selectedSize.value = variant.sizeId
    return true
  }

  return reactive({
    selectedColor,
    selectedSize,
    selectedImage,
    selectedVariantId,
    quantity,
    maxQuantity,
    isSubmitting,
    addError,
    skuLabel,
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
    selectVariant,
    addToBag,
    notifyMe,
    submit,
  }) as ProductPurchase
}
