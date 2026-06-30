<template>
  <section class="container py-10">
    <div class="max-w-2xl">
      <h1 class="text-3xl font-semibold text-neutral-950">{{ heading }}</h1>
      <p class="mt-2 text-sm text-neutral-500">Search results will appear here as the storefront search integration is connected.</p>

      <form class="mt-6 flex flex-col gap-3 sm:flex-row" @submit.prevent="submitSearch">
        <UInput
          v-model="keywordInput"
          icon="i-lucide-search"
          placeholder="Search products"
          size="xl"
          class="flex-1"
          :ui="{ base: 'ring-neutral-300 focus-visible:ring-neutral-900' }"
        />
        <UButton color="neutral" type="submit" label="Search" />
      </form>
    </div>

    <!-- TODO(backend): Replace this placeholder with /api/Search/GetSearchDataSource results. -->
    <EmptyState
      icon="i-lucide-search-x"
      title="No live results yet"
      description="Browse collections while search results are being connected."
    >
      <template #action>
        <UButton to="/collections" color="neutral" variant="outline">Browse products</UButton>
      </template>
    </EmptyState>
  </section>
</template>

<script setup lang="ts">
import { buildSearchPath, normalizeSearchKeyword } from '~~/utils/search'

const route = useRoute()

const keyword = computed(() => normalizeSearchKeyword(String(route.params.keyword ?? '')))
const keywordInput = ref(keyword.value)
const heading = computed(() => keyword.value ? `Search results for "${keyword.value}"` : 'Search results')

watch(keyword, (value) => {
  keywordInput.value = value
})

useSeoMeta({
  title: () => keyword.value ? `Search: ${keyword.value} - OZERO` : 'Search - OZERO',
  description: () => keyword.value ? `Search OZERO for ${keyword.value}.` : 'Search OZERO products, collections, and stories.',
})

async function submitSearch() {
  await navigateTo(buildSearchPath(keywordInput.value))
}
</script>
