<template>
  <div v-if="features.length" class="mt-8 border-t border-neutral-200 pt-6">
    <button
      type="button"
      class="flex items-center gap-2 text-sm font-semibold text-neutral-900 transition-opacity hover:opacity-70"
      @click="onSave"
    >
      <UIcon name="i-lucide-heart" class="size-5 shrink-0" />
      <span>{{ $t('commerce.product.save') }}</span>
    </button>

    <p class="mt-6 text-sm font-semibold text-neutral-900">{{ $t('commerce.product.features') }}</p>

    <div class="mt-3 space-y-3">
      <button
        v-for="(feature, index) in features"
        :key="index"
        type="button"
        class="flex w-full items-center gap-3 text-left transition-opacity hover:opacity-70"
        @click="nav.open(index)"
      >
        <UIcon :name="feature.icon || 'i-lucide-circle-dot'" class="size-5 shrink-0 text-neutral-900" />
        <span class="text-sm font-semibold text-neutral-900 underline underline-offset-4">{{ feature.title }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ProductFeature } from '~~/types/product'
import { ProductDetailsNavKey } from '~~/composables/useProductDetailsNav'

defineProps<{ features: ProductFeature[] }>()

const nav = inject(ProductDetailsNavKey)!

function onSave() {
  // TODO(phase2): hook up wishlist/save
}
</script>
