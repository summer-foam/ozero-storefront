<template>
  <div class="md:sticky md:top-20">
    <p v-if="product.subtitle" class="mb-1 text-xs uppercase tracking-[0.1em] text-neutral-500">{{ product.subtitle }}</p>
    <h1 class="text-2xl font-bold leading-tight md:text-3xl">{{ product.title }}</h1>

    <div class="mt-3 flex items-center gap-3">
      <span class="text-lg">{{ priceLabel }}</span>
      <span v-if="product.rating" class="text-xs text-neutral-500">
        <span class="text-[#FFA300]">★</span> {{ product.rating.average }} · {{ product.rating.count }} reviews
      </span>
    </div>

    <div class="mt-6 space-y-5">
      <ColorSelector v-if="product.colors.length" v-model="selectedColor" :colors="product.colors" />
      <SizeSelector v-if="product.sizes.length" v-model="selectedSize" :sizes="product.sizes" @open-size-guide="onOpenSizeGuide" />
      <div>
        <p class="mb-2 text-xs uppercase tracking-[0.1em] text-neutral-500">Quantity</p>
        <QuantityStepper v-model="quantity" />
      </div>
    </div>

    <button
      type="button"
      class="mt-6 flex h-12 w-full items-center justify-center text-xs font-semibold uppercase tracking-[0.12em] transition-opacity"
      :class="canAdd
        ? 'bg-neutral-900 text-white hover:opacity-80'
        : 'cursor-not-allowed bg-[#E2E2E2] text-neutral-500'"
      :disabled="!canAdd"
      @click="addToBag"
    >{{ addLabel }}</button>

    <ul v-if="product.features.length" class="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-600">
      <li v-for="feature in product.features.slice(0, 3)" :key="feature.title">✓ {{ feature.title }}</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { ProductDetail } from '~~/types/product'
import { findVariant, isVariantAvailable, resolvePrice } from '~~/utils/variant'
import { formatPriceLabel } from '~~/utils/price'

const props = defineProps<{ product: ProductDetail }>()

const cartStore = useCartStore()

const selectedColor = ref(props.product.colors[0]?.id ?? '')
const selectedSize = ref('')
const quantity = ref(1)

watch(() => props.product.id, () => {
  selectedColor.value = props.product.colors[0]?.id ?? ''
  selectedSize.value = ''
  quantity.value = 1
})

const priceLabel = computed(() =>
  formatPriceLabel(resolvePrice(props.product, selectedColor.value, selectedSize.value), props.product.currency)
)

const needsColor = computed(() => props.product.colors.length > 0)
const needsSize = computed(() => props.product.sizes.length > 0)

const available = computed(() =>
  !props.product.variants.length || isVariantAvailable(props.product.variants, selectedColor.value, selectedSize.value)
)

const canAdd = computed(() =>
  (!needsColor.value || !!selectedColor.value)
  && (!needsSize.value || !!selectedSize.value)
  && available.value
)

const addLabel = computed(() => {
  if (needsSize.value && !selectedSize.value) return 'Please select a size'
  if (!available.value) return 'Sold Out'
  return 'Add to Bag'
})

function onOpenSizeGuide() {
  // TODO(phase2): hook up size guide modal
}

function addToBag() {
  if (!canAdd.value) return
  const variant = findVariant(props.product.variants, selectedColor.value, selectedSize.value)
  const colorName = props.product.colors.find(c => c.id === selectedColor.value)?.name ?? ''
  const sizeLabel = props.product.sizes.find(s => s.id === selectedSize.value)?.label ?? ''
  const variantLabel = [colorName, sizeLabel].filter(Boolean).join(' / ')

  cartStore.addItem({
    id: variant?.skuId ?? `${props.product.id}-${selectedColor.value}-${selectedSize.value}`,
    productId: props.product.id,
    skuId: variant?.skuId ?? `${props.product.id}-${selectedColor.value}-${selectedSize.value}`,
    title: variantLabel ? `${props.product.title} — ${variantLabel}` : props.product.title,
    quantity: quantity.value,
    price: resolvePrice(props.product, selectedColor.value, selectedSize.value),
  })
}
</script>
