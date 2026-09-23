<template>
  <section class="container pt-8">
    <Breadcrumb :items="breadcrumb" />
    <div class="mt-6">
      <h1 class="text-2xl font-bold tracking-tight md:text-3xl">{{ title }}</h1>
      <p v-if="description" class="mt-2 max-w-2xl text-sm text-neutral-500">{{ description }}</p>
      <p v-if="count != null" class="mt-3 text-xs uppercase tracking-widest text-neutral-400">{{ count }} {{ $t('copy.products_m4k32l') }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  banner?: string
  count?: number
  breadcrumb: { label: string; to?: string }[]
}>()
</script>
