<template>
  <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-neutral-200 py-4">
    <div class="flex justify-start">
      <UButton
        class="hidden lg:inline-flex"
        variant="outline"
        color="neutral"
        :icon="filtersVisible ? 'i-lucide-x' : 'i-lucide-sliders-horizontal'"
        :label="filtersVisible ? 'Hide Filters' : 'Show Filters'"
        :aria-expanded="filtersVisible"
        @click="emit('toggle-filters')"
      />
    </div>

    <p class="text-center text-xs uppercase tracking-[0.1em] text-neutral-500">{{ count }} {{ $t('commerce.collection.results') }}</p>

    <div class="flex items-center justify-end gap-3">
      <UButton
        class="lg:hidden"
        variant="outline"
        color="neutral"
        icon="i-lucide-sliders-horizontal"
        label="Filter & Sort"
        @click="emit('open-filters')"
      />
      <span class="hidden text-sm font-medium text-neutral-700 lg:inline">{{ $t('commerce.collection.sortBy') }}</span>
      <USelect
        :model-value="sort"
        :items="sortItems"
        value-key="value"
        :aria-label="$t('commerce.collection.sortProducts')"
        class="hidden w-42 lg:block"
        @update:model-value="emit('update:sort', $event as SortKey)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { SortKey } from '~~/types/collection'
import { SORT_OPTIONS } from '~~/utils/collection-filters'

defineProps<{ count: number; sort: SortKey; filtersVisible: boolean }>()
const emit = defineEmits<{
  'update:sort': [SortKey]
  'open-filters': []
  'toggle-filters': []
}>()

const sortItems = SORT_OPTIONS.map(o => ({ label: o.label, value: o.key }))
</script>
