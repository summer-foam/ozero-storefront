<script setup lang="ts">
import type { ProductDetail } from '~~/types/product'
import { ProductPurchaseKey } from '~~/composables/useProductPurchase'
const props = defineProps<{ product: ProductDetail }>()
const purchase = inject(ProductPurchaseKey)!
const desktop = useMediaQuery('(min-width: 901px)')
const target = shallowRef<HTMLElement | null>(null)
const header = shallowRef<HTMLElement | null>(null)
const headerHeight = ref(56)
const visible = ref(false)
const above = ref(false)
const ready = ref(false)
useResizeObserver(header, () => { headerHeight.value = header.value?.getBoundingClientRect().height ?? 56 })
useIntersectionObserver(target, ([entry]) => {
  if (!entry) return
  visible.value = entry.isIntersecting
  above.value = entry.boundingClientRect.bottom < headerHeight.value
  ready.value = true
}, { rootMargin: '-56px 0px 0px 0px', threshold: 0 })
onMounted(() => {
  header.value = document.querySelector('header')
  target.value = document.getElementById('pdp-purchase-action')
})
watch(() => props.product.id, async () => {
  ready.value = false
  await nextTick()
  target.value = document.getElementById('pdp-purchase-action')
})
</script>

<template>
  <div v-if="ready && !visible && (!desktop || above)" class="pdp-sticky" :style="{ '--header-height': `${headerHeight}px` }">
    <div class="pdp-sticky__identity">
      <NuxtImg :src="purchase.selectedImage || product.image" :alt="product.title" width="48" height="60" sizes="48px" class="h-[60px] w-12 object-cover" />
      <div class="min-w-0"><p class="truncate text-sm">{{ product.title }}</p><p class="mt-1 text-xs text-neutral-500">{{ product.subtitle }}</p></div>
      <span class="ml-auto shrink-0 text-sm">{{ purchase.priceLabel }}</span>
    </div>
    <ProductPurchaseAction class="pdp-sticky__action" />
  </div>
</template>

<style scoped>
.pdp-sticky { position: fixed; bottom: 0; left: 0; right: 0; z-index: 40; padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); background: white; border-top: 1px solid #ddd; }
.pdp-sticky__identity { display: none; }
@media (min-width: 901px) {
  .pdp-sticky { top: var(--header-height); bottom: auto; padding: 12px 48px; display: flex; align-items: center; gap: 32px; border-top: 0; border-bottom: 1px solid #ddd; }
  .pdp-sticky__identity { display: flex; align-items: center; gap: 16px; flex: 1; min-width: 0; }
  .pdp-sticky__action { width: 280px; }
}
</style>
