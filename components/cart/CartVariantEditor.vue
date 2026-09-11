<template>
  <UModal
    :open="open"
    :title="$t('commerce.cart.actions.editTitle')"
    :description="item?.title"
    :dismissible="!busy"
    :close="!busy"
    :ui="{ content: 'sm:max-w-lg', footer: 'justify-end' }"
    @update:open="value => { if (!value && !busy) emit('close') }"
  >
    <template #body>
      <p v-if="loading" role="status">{{ $t('commerce.cart.actions.loadingOptions') }}</p>
      <div v-if="error" role="alert" class="mb-5 space-y-3 text-sm text-red-700">
        <p>{{ $t(error) }}</p>
        <UButton color="neutral" variant="outline" :disabled="busy || loading" @click="emit('retry')">{{ $t('commerce.wishlist.retry') }}</UButton>
      </div>
      <fieldset v-if="product && item" :disabled="busy || loading" class="min-w-0 space-y-6">
        <legend class="sr-only">{{ $t('commerce.cart.actions.options') }}</legend>
        <div class="flex items-center gap-4">
          <NuxtImg v-if="product.image" :src="product.image" :alt="product.title" class="size-20 bg-neutral-100 object-cover" />
          <div>
            <p class="font-semibold">{{ product.title }}</p>
            <p class="mt-1 text-sm text-neutral-600">{{ $t('commerce.cart.actions.quantityKept', { count: item.quantity }) }}</p>
            <p v-if="selectedVariant" class="mt-2 font-semibold">{{ format(selectedVariant.price, product.currency) }} <span class="text-xs font-normal text-neutral-500">{{ $t('commerce.cart.actions.perItem') }}</span></p>
          </div>
        </div>
        <template v-if="simpleOptions">
          <div class="overflow-x-auto p-2">
            <ColorSelector v-if="product.colors.length" v-model="selectedColor" :colors="product.colors" :unavailable="unavailableColors" />
          </div>
          <SizeSelector v-if="product.sizes.length" v-model="selectedSize" :sizes="product.sizes" :unavailable="unavailableSizes" hide-size-guide />
        </template>
        <div v-else>
          <label :for="selectId" class="block text-sm font-medium">
            {{ $t('commerce.cart.actions.options') }}
            <select :id="selectId" v-model="selectedSku" class="mt-2 min-h-11 w-full border border-neutral-300 bg-white px-3 text-base">
              <option v-for="variant in product.variants" :key="variant.skuId" :value="variant.skuId" :disabled="!variant.available">
                {{ variant.title || [variant.colorId, variant.sizeId].filter(Boolean).join(' / ') || variant.skuId }}{{ variant.available ? '' : ` — ${$t('commerce.product.soldOutOnline')}` }}
              </option>
            </select>
          </label>
        </div>
        <p v-if="!selectedVariant?.available" role="status" class="text-sm text-red-700">{{ $t('commerce.product.soldOutOnline') }}</p>
        <p v-if="product.variants.length === 1" class="text-sm text-neutral-600">{{ $t('commerce.cart.actions.noOtherOptions') }}</p>
      </fieldset>
    </template>
    <template #footer>
      <UButton data-test="cancel-variant" color="neutral" variant="outline" :disabled="busy" @click="emit('close')">{{ $t('commerce.cart.actions.cancel') }}</UButton>
      <UButton data-test="confirm-variant" color="neutral" :disabled="!canConfirm" :loading="busy" @click="confirm">{{ $t('commerce.cart.actions.update') }}</UButton>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { CartItem } from '~~/types/cart'
import type { ProductDetail } from '~~/types/product'

const props = defineProps<{ open: boolean; item: CartItem | null; product: ProductDetail | null; loading?: boolean; busy?: boolean; error?: string; syncError?: boolean }>()
const emit = defineEmits<{ close: []; retry: []; confirm: [skuId: string] }>()
const { format } = useCurrency()
const selectId = useId()
const selectedColor = ref('')
const selectedSize = ref('')
const selectedSku = ref('')
watch(() => [props.product, props.item?.skuId], () => {
  const variant = props.product?.variants.find(variant => variant.skuId === props.item?.skuId)
  selectedColor.value = variant?.colorId ?? ''
  selectedSize.value = variant?.sizeId ?? ''
  selectedSku.value = variant?.skuId ?? ''
}, { immediate: true })

// Products with additional options need the full variant title to distinguish SKUs.
const simpleOptions = computed(() => {
  const variants = props.product?.variants ?? []
  return new Set(variants.map(variant => JSON.stringify([variant.colorId, variant.sizeId]))).size === variants.length
    && Boolean(props.product?.colors.length || props.product?.sizes.length)
})
const selectedVariant = computed(() => props.product?.variants.find(variant => simpleOptions.value
  ? variant.colorId === selectedColor.value && variant.sizeId === selectedSize.value
  : variant.skuId === selectedSku.value))
const unavailableColors = computed(() => props.product?.colors.filter(color => !props.product?.variants.some(variant => variant.colorId === color.id && variant.available)).map(color => color.id) ?? [])
const unavailableSizes = computed(() => props.product?.sizes.filter(size => !props.product?.variants.some(variant => variant.sizeId === size.id && variant.colorId === selectedColor.value && variant.available)).map(size => size.id) ?? [])
const canConfirm = computed(() => !props.loading && !props.busy && !props.syncError && selectedVariant.value?.available
  && selectedVariant.value.skuId !== props.item?.skuId
  && (selectedVariant.value.maxQuantity == null || selectedVariant.value.maxQuantity >= (props.item?.quantity ?? 1)))
function confirm() {
  if (canConfirm.value && selectedVariant.value) emit('confirm', selectedVariant.value.skuId)
}
</script>
