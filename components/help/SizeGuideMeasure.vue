<script setup lang="ts">
const steps = [
  { key: 'height', icon: 'i-lucide-ruler' },
  { key: 'weight', icon: 'i-lucide-scale' },
  { key: 'compare', icon: 'i-lucide-table-2' },
] as const
</script>

<template>
  <div class="space-y-7">
    <ol class="space-y-6">
      <li v-for="(step, index) in steps" :key="step.key" class="flex items-start gap-4">
        <span class="flex size-12 shrink-0 items-center justify-center bg-neutral-100">
          <UIcon :name="step.icon" class="size-5 text-brand" aria-hidden="true" />
        </span>
        <div>
          <h3 class="text-sm font-semibold text-neutral-950"><span class="mr-2 text-neutral-500" aria-hidden="true">0{{ index + 1 }}</span>{{ $t(`commerce.sizing.measure.${step.key}Title`) }}</h3>
          <p class="mt-2 text-sm leading-7 text-neutral-600">{{ $t(`commerce.sizing.measure.${step.key}Body`) }}</p>
        </div>
      </li>
    </ol>
    <p class="border-l-2 border-brand bg-neutral-50 px-5 py-4 text-sm leading-7 text-neutral-600">{{ $t('commerce.sizing.fitNote') }}</p>
  </div>
</template>
