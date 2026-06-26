<template>
  <div class="flex items-center justify-between gap-4 border-b border-neutral-200 py-4">
    <p class="text-xs uppercase tracking-[0.1em] text-neutral-500">{{ count }} results</p>
    <div class="flex items-center gap-3">
      <UButton
        class="lg:hidden"
        variant="outline"
        color="neutral"
        icon="i-lucide-sliders-horizontal"
        label="Filters"
        @click="emit('open-filters')"
      />
      <USelect
        :model-value="sort"
        :items="sortItems"
        value-key="value"
        class="w-48"
        @update:model-value="emit('update:sort', $event as SortKey)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { SortKey } from '~~/types/collection'
import { SORT_OPTIONS } from '~~/utils/collection-filters'

defineProps<{ count: number; sort: SortKey }>()
const emit = defineEmits<{ 'update:sort': [SortKey]; 'open-filters': [] }>()

const sortItems = SORT_OPTIONS.map(o => ({ label: o.label, value: o.key }))
</script>
