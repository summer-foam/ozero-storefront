<script setup lang="ts">
import type { SizeGuideUnit } from '~~/types/size-guide'

const unit = defineModel<SizeGuideUnit>({ default: 'metric' })
</script>

<template>
  <div class="inline-flex shrink-0 gap-1 border border-neutral-300 p-1" role="group" :aria-label="$t('commerce.sizing.units')">
    <button
      v-for="value in (['metric', 'imperial'] as const)"
      :key="value"
      type="button"
      :aria-pressed="unit === value"
      class="min-h-10 px-4 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
      :class="unit === value ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'"
      @click="unit = value"
    >
      {{ $t(`commerce.sizing.${value}`) }}
    </button>
  </div>
</template>
