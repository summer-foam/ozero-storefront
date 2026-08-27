<template>
  <UModal v-model:open="ui.isSearchOpen" :ui="{ content: 'sm:max-w-3xl' }">
    <template #content>
      <form class="p-6" @submit.prevent="submitSearch">
        <div class="mb-5 flex items-start justify-between gap-4">
          <div>
            <p class="text-lg font-semibold text-neutral-950">Search OZERO</p>
            <p class="mt-1 text-sm text-neutral-500">Find products, collections, and stories.</p>
          </div>
          <UButton
            icon="i-lucide-x"
            type="button"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Close search"
            @click="ui.closeSearch()"
          />
        </div>

        <UInput
          v-model="keyword"
          autofocus
          icon="i-lucide-search"
          placeholder="Search products"
          size="xl"
          :ui="{ base: 'ring-neutral-300 focus-visible:ring-neutral-900' }"
        />

        <div class="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <UButton
            color="neutral"
            variant="ghost"
            to="/search"
            label="Open search"
            @click="ui.closeSearch()"
          />
          <UButton color="neutral" type="submit" label="Search" />
        </div>

        <SearchDiscovery
          :data="discoveryData"
          :pending="discoveryPending"
          :error="discoveryError"
          compact
          @select="selectDiscoveryWord"
          @retry="refreshDiscovery"
        />
      </form>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { buildSearchPath } from '~~/utils/search'

const ui = useUiStore()
const keyword = ref('')
const {
  data: discoveryData,
  pending: discoveryPending,
  error: discoveryError,
  load: loadDiscovery,
  refresh: refreshDiscovery,
} = useSearchDiscovery()

watch(() => ui.isSearchOpen, (isOpen) => {
  if (isOpen) void loadDiscovery()
})

async function submitSearch() {
  const path = buildSearchPath(keyword.value)
  const navigation = navigateTo(path)

  ui.closeSearch()
  keyword.value = ''
  await navigation
}

function selectDiscoveryWord(word: string) {
  keyword.value = word
  return submitSearch()
}
</script>
