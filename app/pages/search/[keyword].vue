<template>
  <section class="container py-10">
    <div class="max-w-2xl">
      <h1 class="text-3xl font-semibold text-neutral-950">{{ heading }}</h1>
      <p class="mt-2 text-sm text-neutral-500">Find products, collections, and stories from OZERO.</p>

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

    <SearchResults
      :keyword="keyword"
      :products="results.products.value"
      :total-count="results.totalCount.value"
      :pending="results.pending.value"
      :initial-error="results.initialError.value"
      :append-error="results.appendError.value"
      :has-more="results.hasMore.value"
      @retry="results.retry"
      @load-more="results.loadMore"
    >
      <template #discovery>
        <SearchDiscovery
          :data="discoveryData"
          :pending="discoveryPending"
          :error="discoveryError"
          :compact="false"
          @select="selectDiscoveryWord"
          @retry="refreshDiscovery"
        />
      </template>
    </SearchResults>
  </section>
</template>

<script setup lang="ts">
import { buildSearchPath, normalizeSearchKeyword } from '~~/utils/search'

const route = useRoute()

const keyword = computed(() => normalizeSearchKeyword(String(route.params.keyword ?? '')))
const keywordInput = ref(keyword.value)
const heading = computed(() => keyword.value ? `Search results for "${keyword.value}"` : 'Search results')
const results = await useSearchResults(keyword)
const {
  data: discoveryData,
  pending: discoveryPending,
  error: discoveryError,
  load: loadDiscovery,
  refresh: refreshDiscovery,
} = useSearchDiscovery()
const shouldLoadDiscovery = computed(() =>
  !results.pending.value
  && !results.initialError.value
  && !results.appendError.value
  && results.products.value.length === 0,
)

watch(keyword, (value) => {
  keywordInput.value = value
})

onMounted(() => {
  watch(shouldLoadDiscovery, (isEmpty) => {
    if (isEmpty) void loadDiscovery()
  }, { immediate: true })
})

useSeoMeta({
  title: () => keyword.value ? `Search: ${keyword.value} - OZERO` : 'Search - OZERO',
  description: () => keyword.value ? `Search OZERO for ${keyword.value}.` : 'Search OZERO products, collections, and stories.',
  robots: 'noindex,follow',
})

async function submitSearch() {
  await navigateTo(buildSearchPath(keywordInput.value))
}

function selectDiscoveryWord(word: string) {
  keywordInput.value = word
  return submitSearch()
}
</script>
