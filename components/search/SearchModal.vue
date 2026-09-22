<template>
  <USlideover
    v-model:open="ui.isSearchOpen"
    side="right"
    :title="$t('commerce.search.searchOzero')"
    description="Find OZERO products."
    :content="{ onOpenAutoFocus: preventDrawerAutoFocus, onCloseAutoFocus: restoreTriggerFocus }"
    :ui="{
      overlay: 'bg-neutral-950/45 backdrop-blur-[1px]',
      content: 'w-full max-w-[560px] bg-white shadow-2xl ring-0 sm:max-w-[560px]',
    }"
  >
    <template #content>
      <form
        class="flex h-dvh min-h-0 flex-col overflow-hidden bg-white"
        role="search"
        :aria-label="$t('commerce.search.searchOzero')"
        @submit.prevent="submitSearch"
      >
        <header class="shrink-0 border-b border-neutral-200 px-5 py-4 sm:px-6 sm:py-5">
          <div class="flex items-center gap-3">
            <UInput
              id="drawer-search-input"
              v-model="keyword"
              :aria-label="$t('commerce.search.searchProducts')"
              icon="i-lucide-search"
              :placeholder="$t('commerce.search.searchProducts')"
              size="xl"
              class="min-w-0 flex-1"
              :ui="{
                base: 'h-12 bg-neutral-50 text-base ring-1 ring-inset ring-neutral-200 transition-shadow placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-neutral-950',
                trailing: 'pe-1',
              }"
            >
              <template #trailing>
                <UButton
                  icon="i-lucide-arrow-right"
                  type="submit"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  square
                  :aria-label="$t('copy.submitSearch_1da0mbz')"
                />
              </template>
            </UInput>

            <button
              ref="closeButton"
              type="button"
              class="flex size-12 shrink-0 cursor-pointer items-center justify-center text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
              :aria-label="$t('copy.closeSearch_y0d085')"
              @click="ui.closeSearch()"
            >
              <UIcon name="i-lucide-x" class="size-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 sm:px-6">
          <SearchDiscovery
            :data="discoveryData"
            :pending="discoveryPending"
            :error="discoveryError"
            compact
            @select="selectDiscoveryWord"
            @navigate="followDiscoveryProduct"
            @retry="refreshDiscovery"
          />
        </div>
      </form>
    </template>
  </USlideover>
</template>

<script setup lang="ts">
import { buildSearchPath } from '~~/utils/search'

const ui = useUiStore()
const localePath = useLocalePath()
const keyword = ref('')
const closeButton = ref<HTMLButtonElement | null>(null)
let returnFocusTo: HTMLElement | null = null
const {
  data: discoveryData,
  pending: discoveryPending,
  error: discoveryError,
  load: loadDiscovery,
  refresh: refreshDiscovery,
} = useSearchDiscovery()

watch(() => ui.isSearchOpen, (isOpen) => {
  if (isOpen) void loadDiscovery()
}, { immediate: true })

async function submitSearch() {
  const path = buildSearchPath(keyword.value)
  const navigation = navigateTo(localePath(path))

  ui.closeSearch()
  keyword.value = ''
  await navigation
}

function selectDiscoveryWord(word: string) {
  keyword.value = word
  return submitSearch()
}

function followDiscoveryProduct() {
  ui.closeSearch()
  keyword.value = ''
}

function preventDrawerAutoFocus(event: Event) {
  event.preventDefault()
  returnFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
  nextTick(() => closeButton.value?.focus())
}

function restoreTriggerFocus(event: Event) {
  event.preventDefault()
  if (returnFocusTo?.isConnected) returnFocusTo.focus({ preventScroll: true })
  returnFocusTo = null
}
</script>
