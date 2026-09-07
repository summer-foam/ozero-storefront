<template>
  <section class="container py-10">
    <div class="max-w-2xl">
      <h1 class="text-3xl font-semibold text-neutral-950">{{ $t('commerce.search.search') }}</h1>
      <p class="mt-2 text-sm text-neutral-500">{{ $t('copy.findOzeroProducts_juwi5n') }}</p>

      <form class="mt-6 flex flex-col gap-3 sm:flex-row" @submit.prevent="submitSearch">
        <UInput
          v-model="keyword"
          icon="i-lucide-search"
          :placeholder="$t('commerce.search.searchProducts')"
          size="xl"
          class="flex-1"
          :ui="{ base: 'ring-neutral-300 focus-visible:ring-neutral-900' }"
        />
        <UButton color="neutral" type="submit" label="Search" />
      </form>
    </div>

    <SearchDiscovery
      :data="discoveryData"
      :pending="discoveryPending"
      :error="discoveryError"
      :compact="false"
      @select="selectDiscoveryWord"
      @retry="refreshDiscovery"
    />
  </section>
</template>

<script setup lang="ts">
import { buildSearchMetaDescription, buildSearchPath } from '~~/utils/search'

const localePath = useLocalePath()

useSeoMeta({
  title: 'Search - OZERO',
  description: buildSearchMetaDescription(),
})

const keyword = ref('')
const {
  data: discoveryData,
  pending: discoveryPending,
  error: discoveryError,
  load: loadDiscovery,
  refresh: refreshDiscovery,
} = useSearchDiscovery()

void loadDiscovery()

async function submitSearch() {
  await navigateTo(localePath(buildSearchPath(keyword.value)))
}

function selectDiscoveryWord(word: string) {
  keyword.value = word
  return submitSearch()
}
</script>
