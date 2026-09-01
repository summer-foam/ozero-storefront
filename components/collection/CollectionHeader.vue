<template>
  <section class="container pt-8">
    <Breadcrumb :items="breadcrumb" />
<!--    <div v-if="banner" class="mt-6 aspect-[3/1] overflow-hidden rounded-lg bg-neutral-100">-->
<!--      <NuxtImg :src="banner" :alt="title" class="h-full w-full object-cover" />-->
<!--    </div>-->
    <div class="mt-6">
      <h1 class="text-2xl font-bold tracking-tight md:text-3xl">{{ title }}</h1>
      <p v-if="description" class="mt-2 max-w-2xl text-sm text-neutral-500">{{ description }}</p>
      <p class="mt-3 text-xs uppercase tracking-widest text-neutral-400">{{ count }} products</p>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  // banner?: string
  count: number
  breadcrumb: { label: string; to?: string }[]
}>()
</script>
