<template>
  <div class="inline-flex items-center border border-neutral-300">
    <button
      type="button"
      class="flex h-10 w-10 items-center justify-center text-lg transition-colors hover:bg-neutral-100 disabled:opacity-40"
      :disabled="modelValue <= min"
      aria-label="Decrease quantity"
      @click="$emit('update:modelValue', modelValue - 1)"
    >−</button>
    <span class="w-10 text-center text-sm tabular-nums">{{ modelValue }}</span>
    <button
      type="button"
      class="flex h-10 w-10 items-center justify-center text-lg transition-colors hover:bg-neutral-100 disabled:opacity-40"
      :disabled="modelValue >= max"
      aria-label="Increase quantity"
      @click="$emit('update:modelValue', modelValue + 1)"
    >+</button>
  </div>
</template>

<script setup lang="ts">
// TODO(phase2): max 暂为固定 10;接入真实库存后应按 variant.stock 驱动上限。
withDefaults(defineProps<{ modelValue: number; min?: number; max?: number }>(), {
  min: 1,
  max: 10,
})
defineEmits<{ 'update:modelValue': [value: number] }>()
</script>
