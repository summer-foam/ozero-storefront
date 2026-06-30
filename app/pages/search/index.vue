<template>
  <section class="container py-10">
    <div class="max-w-2xl">
      <h1 class="text-3xl font-semibold text-neutral-950">Search</h1>
      <p class="mt-2 text-sm text-neutral-500">Find products, collections, and stories from OZERO.</p>

      <form class="mt-6 flex flex-col gap-3 sm:flex-row" @submit.prevent="submitSearch">
        <UInput
          v-model="keyword"
          icon="i-lucide-search"
          placeholder="Search products"
          size="xl"
          class="flex-1"
          :ui="{ base: 'ring-neutral-300 focus-visible:ring-neutral-900' }"
        />
        <UButton color="neutral" type="submit" label="Search" />
      </form>
    </div>

    <EmptyState
      icon="i-lucide-search"
      title="Start a search"
      description="Enter a keyword above or browse collections."
    >
      <template #action>
        <UButton to="/collections" color="neutral" variant="outline">Browse products</UButton>
      </template>
    </EmptyState>
  </section>
</template>

<script setup lang="ts">
import { buildSearchPath } from '~~/utils/search'

useSeoMeta({
  title: 'Search - OZERO',
  description: 'Search OZERO products, collections, and stories.',
})

const keyword = ref('')

async function submitSearch() {
  await navigateTo(buildSearchPath(keyword.value))
}
</script>
