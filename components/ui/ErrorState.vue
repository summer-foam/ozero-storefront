<template>
  <section class="container flex flex-col items-center py-24 text-center sm:py-32">
    <p v-if="code != null" class="text-6xl font-semibold tracking-tight text-neutral-300 sm:text-7xl">
      {{ code }}
    </p>
    <h1 class="mt-4 text-2xl font-semibold text-neutral-900 sm:text-3xl">
      {{ title }}
    </h1>
    <p v-if="description" class="mt-3 max-w-md text-neutral-600">
      {{ description }}
    </p>
    <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
      <slot name="actions" />
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  code?: number | string
  title: string
  description?: string
}>()
</script>
