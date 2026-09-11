<template>
  <div>
    <div class="mb-2 flex items-center justify-between">
      <p class="text-xs uppercase tracking-[0.1em] text-neutral-500">{{ $t('commerce.product.size') }}</p>
      <button v-if="!hideSizeGuide" type="button" class="text-xs text-neutral-500 underline transition-colors hover:text-neutral-900" @click="$emit('open-size-guide')">{{ $t('commerce.product.sizeGuide') }}</button>
    </div>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="size in sizes"
        :key="size.id"
        type="button"
        class="relative flex h-10 min-w-12 items-center justify-center overflow-hidden px-3 text-sm transition-colors"
        :class="modelValue === size.id
          ? 'border border-neutral-900 bg-neutral-900 text-white'
          : isUnavailable(size.id)
            ? 'border border-neutral-200 text-neutral-300'
            : 'border border-neutral-300 hover:border-neutral-900'"
        :aria-label="isUnavailable(size.id) ? `${size.label} (sold out)` : undefined"
        :aria-pressed="modelValue === size.id"
        @click="$emit('update:modelValue', size.id)"
      >
        {{ size.label }}
        <!-- Diagonal strike-through for sold-out sizes -->
        <span
          v-if="isUnavailable(size.id)"
          class="pointer-events-none absolute left-1/2 top-1/2 h-px w-[150%] -translate-x-1/2 -translate-y-1/2 rotate-[-30deg] bg-neutral-300"
        />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ProductSize } from '~~/types/product'

const props = withDefaults(
  defineProps<{ sizes: ProductSize[]; modelValue: string; unavailable?: string[]; hideSizeGuide?: boolean }>(),
  { unavailable: () => [] },
)
defineEmits<{ 'update:modelValue': [value: string]; 'open-size-guide': [] }>()

const isUnavailable = (id: string) => props.unavailable.includes(id)
</script>
