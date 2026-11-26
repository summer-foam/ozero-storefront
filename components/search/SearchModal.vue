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
              :aria-activedescendant="activeDescendantId"
              icon="i-lucide-search"
              :placeholder="$t('commerce.search.searchProducts')"
              size="xl"
              class="min-w-0 flex-1"
              :ui="{
                base: 'h-12 bg-neutral-50 text-base ring-1 ring-inset ring-neutral-200 transition-shadow placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-neutral-950',
                trailing: 'pe-1',
              }"
              @keydown="handleInputKeydown"
            >
              <template #trailing>
                <div class="flex items-center gap-0.5">
                  <UButton
                    v-if="keyword.length"
                    icon="i-lucide-x"
                    type="button"
                    color="neutral"
                    variant="ghost"
                    size="sm"
                    square
                    :aria-label="$t('commerce.search.clearInput')"
                    @click="clearKeyword"
                  />
                  <UButton
                    icon="i-lucide-arrow-right"
                    type="submit"
                    color="neutral"
                    variant="ghost"
                    size="sm"
                    square
                    :aria-label="$t('copy.submitSearch_1da0mbz')"
                  />
                </div>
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
          <SearchPredictiveResults
            v-if="predictiveActive"
            :query="keyword"
            :data="predictiveResult"
            :pending="predictivePending"
            :error="predictiveError"
            :active-index="activeIndex"
            @select-query="selectDiscoveryWord"
            @navigate="followDiscoveryProduct"
            @retry="refreshPredictive"
          />
          <SearchDiscovery
            v-else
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

type PredictiveNavTarget =
  | { type: 'query'; value: string }
  | { type: 'path'; value: string }

const ui = useUiStore()
const localePath = useLocalePath()
const keyword = ref('')
const activeIndex = ref(-1)
const closeButton = ref<HTMLButtonElement | null>(null)
let returnFocusTo: HTMLElement | null = null

const isDrawerOpen = computed(() => ui.isSearchOpen)
const {
  data: discoveryData,
  pending: discoveryPending,
  error: discoveryError,
  load: loadDiscovery,
  refresh: refreshDiscovery,
} = useSearchDiscovery()

const {
  result: predictiveResult,
  pending: predictivePending,
  error: predictiveError,
  isActive: predictiveActive,
  refresh: refreshPredictive,
  reset: resetPredictive,
} = usePredictiveSearch(keyword, { active: isDrawerOpen })

const navTargets = computed<PredictiveNavTarget[]>(() => {
  if (!predictiveActive.value) return []
  return [
    ...predictiveResult.value.queries.map(item => ({ type: 'query' as const, value: item.text })),
    ...predictiveResult.value.products.map(item => ({ type: 'path' as const, value: `/product/${item.slug}` })),
    ...predictiveResult.value.collections.map(item => ({ type: 'path' as const, value: `/collections/${item.handle}` })),
    ...predictiveResult.value.articles.map(item => ({ type: 'path' as const, value: `/blog/${item.handle}` })),
  ]
})

const activeDescendantId = computed(() =>
  activeIndex.value >= 0 && activeIndex.value < navTargets.value.length
    ? `predictive-option-${activeIndex.value}`
    : undefined,
)

watch(navTargets, () => {
  activeIndex.value = -1
})

watch(() => ui.isSearchOpen, (isOpen) => {
  if (isOpen) {
    void loadDiscovery()
  }
  else {
    activeIndex.value = -1
    resetPredictive()
  }
}, { immediate: true })

function clearKeyword() {
  keyword.value = ''
  activeIndex.value = -1
  resetPredictive()
}

async function submitSearch() {
  if (activeIndex.value >= 0 && activeIndex.value < navTargets.value.length) {
    const selected = navTargets.value[activeIndex.value]!
    if (selected.type === 'query') {
      keyword.value = selected.value
    }
    else {
      const navigation = navigateTo(localePath(selected.value))
      ui.closeSearch()
      keyword.value = ''
      activeIndex.value = -1
      await navigation
      return
    }
  }

  const path = buildSearchPath(keyword.value)
  const navigation = navigateTo(localePath(path))

  ui.closeSearch()
  keyword.value = ''
  activeIndex.value = -1
  await navigation
}

function handleInputKeydown(event: KeyboardEvent) {
  if (!predictiveActive.value || !navTargets.value.length) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % navTargets.value.length
  }
  else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = activeIndex.value <= 0
      ? navTargets.value.length - 1
      : activeIndex.value - 1
  }
  else if (event.key === 'Escape' && activeIndex.value >= 0) {
    event.preventDefault()
    activeIndex.value = -1
  }
}

function selectDiscoveryWord(word: string) {
  keyword.value = word
  activeIndex.value = -1
  return submitSearch()
}

function followDiscoveryProduct() {
  ui.closeSearch()
  keyword.value = ''
  activeIndex.value = -1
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
