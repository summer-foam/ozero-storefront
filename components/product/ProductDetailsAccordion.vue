<template>
  <section v-if="features.length" ref="root" class="container scroll-mt-24 py-16">
    <h2 class="mb-6 text-xl font-bold tracking-tight">{{ $t('commerce.product.features') }}</h2>
    <UAccordion v-model="nav.openValue" :items="items">
      <template #body="{ item }">
        <p class="pb-4 text-sm leading-relaxed text-neutral-600">{{ item.description }}</p>
      </template>
    </UAccordion>
  </section>
</template>

<script setup lang="ts">
import type { ProductFeature } from '~~/types/product'
import { ProductDetailsNavKey } from '~~/composables/useProductDetailsNav'

const props = defineProps<{ features: ProductFeature[] }>()

const nav = inject(ProductDetailsNavKey)!

const root = ref<HTMLElement | null>(null)
onMounted(() => nav.registerAnchor(root.value))

const items = computed(() =>
  props.features.map((f, i) => ({
    label: f.title,
    icon: f.icon || 'i-lucide-circle-dot',
    value: String(i),
    description: f.description,
  }))
)
</script>
