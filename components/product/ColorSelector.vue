<template>
  <div>
    <p class="mb-2 text-xs uppercase tracking-[0.1em] text-neutral-500">
      Colour<span v-if="selectedName" class="ml-2 text-neutral-900">{{ selectedName }}</span>
    </p>
    <div class="flex gap-2">
      <button
        v-for="color in colors"
        :key="color.id"
        type="button"
        class="h-9 w-9 rounded-full border transition-transform hover:scale-105"
        :class="modelValue === color.id ? 'border-2 border-[#FFA300]' : 'border-neutral-300'"
        :style="{ backgroundColor: color.swatch || '#E2E2E2' }"
        :aria-label="color.name"
        :aria-pressed="modelValue === color.id"
        @click="$emit('update:modelValue', color.id)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ProductColor } from '~~/types/product'

const props = defineProps<{ colors: ProductColor[]; modelValue: string }>()
defineEmits<{ 'update:modelValue': [value: string] }>()

const selectedName = computed(() => props.colors.find(c => c.id === props.modelValue)?.name ?? '')
</script>
