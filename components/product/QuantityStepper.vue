<template>
  <div class="inline-flex items-center border border-neutral-300">
    <button
      type="button"
      class="flex h-10 w-10 items-center justify-center text-lg transition-colors hover:bg-neutral-100 disabled:opacity-40"
      :disabled="modelValue <= min"
      :aria-label="$t('copy.decreaseQuantity_e1it0y')"
      @click="$emit('update:modelValue', modelValue - 1)"
    >−</button>
    <span class="w-10 text-center text-sm tabular-nums">{{ modelValue }}</span>
    <button
      type="button"
      class="flex h-10 w-10 items-center justify-center text-lg transition-colors hover:bg-neutral-100 disabled:opacity-40"
      :disabled="modelValue >= max"
      :aria-label="$t('copy.increaseQuantity_ocum1y')"
      @click="$emit('update:modelValue', modelValue + 1)"
    >+</button>
  </div>
</template>

<script setup lang="ts">
// Cart flows and the PDP purchase controller pass the current SKU stock when
// available; the default remains a safe fallback for incomplete API payloads.
withDefaults(defineProps<{ modelValue: number; min?: number; max?: number }>(), {
  min: 1,
  max: 10,
})
defineEmits<{ 'update:modelValue': [value: number] }>()
</script>
