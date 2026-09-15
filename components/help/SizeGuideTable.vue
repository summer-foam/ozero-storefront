<script setup lang="ts">
import type { SizeGuideGroup, SizeGuideUnit } from '~~/types/size-guide'
import { formatSizeRange } from '~~/utils/size-guide'

defineProps<{ group: SizeGuideGroup; unit: SizeGuideUnit }>()
</script>

<template>
  <div class="overflow-x-auto border border-neutral-200">
    <table class="w-full border-collapse text-left text-sm tabular-nums">
      <caption class="sr-only">{{ $t('commerce.sizing.tableCaption', { category: $t(`commerce.sizing.categories.${group.id}`) }) }}</caption>
      <thead class="bg-neutral-900 text-white">
        <tr>
          <th scope="col" class="w-1/3 px-4 py-4 text-xs font-medium sm:px-6">{{ $t('commerce.sizing.height') }} <span class="whitespace-nowrap">({{ unit === 'metric' ? 'cm' : 'in' }})</span></th>
          <th scope="col" class="w-1/3 px-4 py-4 text-xs font-medium sm:px-6">{{ $t('commerce.sizing.weight') }} <span class="whitespace-nowrap">({{ unit === 'metric' ? 'kg' : 'lb' }})</span></th>
          <th scope="col" class="w-1/3 px-4 py-4 text-xs font-medium sm:px-6">{{ $t('commerce.sizing.recommended') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in group.rows" :key="row.size" class="border-t border-neutral-200 odd:bg-white even:bg-neutral-50">
          <td class="whitespace-nowrap px-4 py-4 text-neutral-600 sm:px-6">{{ formatSizeRange(row.height, 'height', unit) }}</td>
          <td class="whitespace-nowrap px-4 py-4 text-neutral-600 sm:px-6">{{ formatSizeRange(row.weight, 'weight', unit) }}</td>
          <th scope="row" class="px-4 py-4 font-semibold text-neutral-950 sm:px-6">{{ row.size }}</th>
        </tr>
      </tbody>
    </table>
  </div>
</template>
