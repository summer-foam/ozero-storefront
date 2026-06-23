<template>
  <div>
    <div class="mb-2 flex items-center justify-between">
      <p class="text-xs uppercase tracking-[0.1em] text-neutral-500">Size</p>
      <button type="button" class="text-xs text-neutral-500 underline transition-colors hover:text-neutral-900" @click="$emit('open-size-guide')">Size Guide</button>
    </div>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="size in sizes"
        :key="size.id"
        type="button"
        class="flex h-10 min-w-12 items-center justify-center px-3 text-sm transition-colors"
        :class="modelValue === size.id
          ? 'border border-neutral-900 bg-neutral-900 text-white'
          : 'border border-neutral-300 hover:border-neutral-900'"
        :aria-pressed="modelValue === size.id"
        @click="$emit('update:modelValue', size.id)"
      >{{ size.label }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ProductSize } from '~~/types/product'

defineProps<{ sizes: ProductSize[]; modelValue: string }>()
defineEmits<{ 'update:modelValue': [value: string]; 'open-size-guide': [] }>()
</script>
