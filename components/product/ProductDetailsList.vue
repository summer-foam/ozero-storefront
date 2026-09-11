<template>
  <div class="mt-8 border-t border-neutral-200 pt-6">
    <button
      type="button"
      class="flex items-center gap-2 text-sm font-semibold text-neutral-900 transition-opacity hover:opacity-70"
      :aria-pressed="saved"
      :aria-busy="saveBusy"
      :disabled="saveBusy || saveDisabled"
      @click="$emit('save')"
    >
      <UIcon :name="saveBusy ? 'i-lucide-loader-circle' : saved ? 'i-lucide-heart-handshake' : 'i-lucide-heart'" class="size-5 shrink-0" :class="{ 'animate-spin': saveBusy, 'text-red-600': saved }" />
      <span>{{ $t(saved ? 'commerce.wishlist.saved' : 'commerce.product.save') }}</span>
    </button>
    <p v-if="saveError" role="alert" class="mt-2 text-sm text-red-700">{{ saveError }}</p>
    <button v-if="saveError" type="button" class="mt-2 text-sm underline" @click="$emit('retry-save')">{{ $t('commerce.wishlist.retry') }}</button>

    <p v-if="features.length" class="mt-6 text-sm font-semibold text-neutral-900">{{ $t('commerce.product.features') }}</p>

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

defineProps<{ features: ProductFeature[]; saved?: boolean; saveBusy?: boolean; saveDisabled?: boolean; saveError?: string }>()
defineEmits<{ save: []; 'retry-save': [] }>()

const nav = inject(ProductDetailsNavKey)!

</script>
