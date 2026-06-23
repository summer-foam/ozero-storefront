import type { InjectionKey } from 'vue'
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
