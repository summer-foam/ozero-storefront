<template>
  <section class="container py-10">
    <div class="max-w-2xl">
      <h1 class="text-3xl font-semibold text-neutral-950">{{ heading }}</h1>
      <p class="mt-2 text-sm text-neutral-500">{{ $t('copy.findOzeroProducts_juwi5n') }}</p>

      <form class="mt-6 flex flex-col gap-3 sm:flex-row" @submit.prevent="submitSearch">
        <UInput
          v-model="keywordInput"
          icon="i-lucide-search"
          :placeholder="$t('commerce.search.searchProducts')"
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
          :pending="discoveryUiPending"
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
import { buildSearchMetaDescription, buildSearchPath, normalizeSearchKeyword } from '~~/utils/search'

const route = useRoute()
const localePath = useLocalePath()

const keyword = computed(() => normalizeSearchKeyword(String(route.params.keyword ?? '')))
const keywordInput = ref(keyword.value)
const heading = computed(() => keyword.value ? `Search results for "${keyword.value}"` : 'Search results')
const results = await useSearchResults(keyword)
useAnalyticsSearch(keyword, results)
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
const discoveryRequestSettled = ref(false)
const discoveryUiPending = computed(() =>
  discoveryPending.value
  || (shouldLoadDiscovery.value && !discoveryRequestSettled.value),
)

watch(keyword, (value) => {
  keywordInput.value = value
})

onMounted(() => {
  watch(shouldLoadDiscovery, (isEmpty) => {
    if (!isEmpty) return

    discoveryRequestSettled.value = false
    void Promise.resolve(loadDiscovery()).finally(() => {
      discoveryRequestSettled.value = true
    })
  }, { immediate: true })
})

useSeoMeta({
  title: () => keyword.value ? `Search: ${keyword.value} - OZERO` : 'Search - OZERO',
  description: () => buildSearchMetaDescription(keyword.value),
  robots: 'noindex,follow',
})

async function submitSearch() {
  await navigateTo(localePath(buildSearchPath(keywordInput.value)))
}

function selectDiscoveryWord(word: string) {
  keywordInput.value = word
  return submitSearch()
}
</script>
