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
        class="relative h-9 w-9 overflow-hidden rounded-full border transition-transform"
        :class="[
          modelValue === color.id ? 'border-2 border-[#FFA300]' : 'border-neutral-300',
          isUnavailable(color.id)
            ? 'cursor-not-allowed opacity-50'
            : 'hover:scale-105',
        ]"
        :style="{ backgroundColor: color.swatch || '#E2E2E2' }"
        :aria-label="isUnavailable(color.id) ? `${color.name} (sold out)` : color.name"
        :aria-pressed="modelValue === color.id"
        :aria-disabled="isUnavailable(color.id)"
        :disabled="isUnavailable(color.id)"
        @click="!isUnavailable(color.id) && $emit('update:modelValue', color.id)"
      >
        <!-- Diagonal strike-through for sold-out colours -->
        <span
          v-if="isUnavailable(color.id)"
          class="pointer-events-none absolute left-1/2 top-1/2 h-px w-[140%] -translate-x-1/2 -translate-y-1/2 rotate-45 bg-neutral-500"
        />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ProductColor } from '~~/types/product'

const props = withDefaults(
  defineProps<{ colors: ProductColor[]; modelValue: string; unavailable?: string[] }>(),
  { unavailable: () => [] },
)
defineEmits<{ 'update:modelValue': [value: string] }>()

const selectedName = computed(() => props.colors.find(c => c.id === props.modelValue)?.name ?? '')
const isUnavailable = (id: string) => props.unavailable.includes(id)
</script>
