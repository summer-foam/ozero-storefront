<template>
  <div class="inline-flex shrink-0 items-center border border-neutral-300" :class="compact ? 'rounded bg-white text-neutral-950' : ''">
    <button
      type="button"
      class="flex items-center justify-center transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
      :class="compact ? 'h-6 w-6 text-sm' : 'h-10 w-10 text-lg'"
      :disabled="modelValue <= min"
      :aria-label="$t('copy.decreaseQuantity_e1it0y')"
      @click="$emit('update:modelValue', modelValue - 1)"
    >−</button>
    <span class="text-center tabular-nums" :class="compact ? 'min-w-6 px-0.5 text-xs' : 'w-10 text-sm'">{{ modelValue }}</span>
    <button
      type="button"
      class="flex items-center justify-center transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
      :class="compact ? 'h-6 w-6 text-sm' : 'h-10 w-10 text-lg'"
      :disabled="modelValue >= max"
      :aria-label="$t('copy.increaseQuantity_ocum1y')"
      @click="$emit('update:modelValue', modelValue + 1)"
    >+</button>
  </div>
</template>

<script setup lang="ts">
// Cart flows and the PDP purchase controller pass the current SKU stock when
// available; the default remains a safe fallback for incomplete API payloads.
withDefaults(defineProps<{ modelValue: number; min?: number; max?: number; compact?: boolean }>(), {
  min: 1,
  max: 10,
})
defineEmits<{ 'update:modelValue': [value: number] }>()
</script>
