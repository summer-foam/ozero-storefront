<template>
  <div>
    <p class="mb-2 text-xs uppercase tracking-[0.1em] text-neutral-500">
      {{ $t('commerce.product.colour') }}<span v-if="selectedName" class="ml-2 text-neutral-900">{{ selectedName }}</span>
    </p>
    <div class="flex gap-[18px]">
      <button
        v-for="color in colors"
        :key="color.id"
        type="button"
        class="relative h-9 w-9 rounded-full border border-neutral-200 ring-offset-[5px] ring-offset-white transition-transform hover:scale-105"
        :class="
          modelValue === color.id
            ? 'ring-2 ring-black'
            : 'ring-2 ring-transparent hover:ring-neutral-300'
        "
        :style="{ backgroundColor: color.swatch || '#E2E2E2' }"
        :aria-label="isUnavailable(color.id) ? `${color.name} (sold out)` : color.name"
        :aria-pressed="modelValue === color.id"
        @click="$emit('update:modelValue', color.id)"
      >
        <!-- Sold-out: muting overlay + black strike-through through both ends -->
        <template v-if="isUnavailable(color.id)">
          <span class="pointer-events-none absolute inset-0 rounded-full bg-white/45" />
          <span
            class="pointer-events-none absolute left-1/2 top-1/2 h-px w-[140%] -translate-x-1/2 -translate-y-1/2 rotate-45 bg-black"
          />
        </template>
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
