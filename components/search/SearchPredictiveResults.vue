<template>
  <section
    class="py-5"
    :aria-label="$t('commerce.search.suggestions')"
    data-predictive-search="true"
  >
    <div
      v-if="error"
      class="flex items-center gap-2 text-sm text-neutral-600"
      role="alert"
    >
      <UIcon name="i-lucide-circle-alert" class="size-4 shrink-0" aria-hidden="true" />
      <span>{{ $t('commerce.search.suggestionsError') }}</span>
      <UButton
        type="button"
        color="neutral"
        variant="link"
        size="sm"
        :label="$t('commerce.guestLookup.retry')"
        @click="emit('retry')"
      />
    </div>

    <div
      v-else-if="pending && !hasAnyResults"
      class="space-y-5"
      role="status"
      aria-live="polite"
      data-predictive-loading="true"
    >
      <p class="sr-only">{{ $t('commerce.search.loadingSuggestions') }}</p>
      <div class="flex flex-wrap gap-2" aria-hidden="true">
        <span
          v-for="item in 4"
          :key="`q-skeleton-${item}`"
          class="h-9 w-24 animate-pulse rounded-full bg-neutral-200 motion-reduce:animate-none"
        />
      </div>
      <div class="space-y-3" aria-hidden="true">
        <div
          v-for="item in 4"
          :key="`p-skeleton-${item}`"
          class="flex items-center gap-3"
        >
          <div class="size-14 shrink-0 animate-pulse bg-neutral-200 motion-reduce:animate-none" />
          <div class="flex-1 space-y-2">
            <div class="h-3.5 w-3/4 animate-pulse bg-neutral-200 motion-reduce:animate-none" />
            <div class="h-3 w-1/4 animate-pulse bg-neutral-200 motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="hasAnyResults" class="space-y-6">
      <div v-if="data.queries.length">
        <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">
          {{ $t('commerce.search.suggestions') }}
        </h2>
        <ul
          id="predictive-search-listbox"
          role="listbox"
          class="mt-2.5 flex flex-wrap gap-2"
          :aria-label="$t('commerce.search.suggestions')"
        >
          <li
            v-for="(suggestion, index) in data.queries"
            :key="suggestion.text"
            role="option"
            :aria-selected="activeIndex === index"
          >
            <button
              :id="`predictive-option-${index}`"
              type="button"
              class="min-h-10 cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
              :class="activeIndex === index
                ? 'border-neutral-950 bg-neutral-950 text-white'
                : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-950 hover:text-neutral-950'"
              :data-predictive-query="suggestion.text"
              @click="emit('selectQuery', suggestion.text)"
            >
              <template v-for="(segment, segIndex) in suggestion.segments" :key="segIndex">
                <strong v-if="segment.highlight" class="font-semibold">{{ segment.text }}</strong>
                <span v-else>{{ segment.text }}</span>
              </template>
            </button>
          </li>
        </ul>
      </div>

      <div v-if="data.products.length">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">
            {{ $t('commerce.search.matchingProducts') }}
          </h2>
          <span v-if="pending" class="text-xs text-neutral-400">
            {{ $t('commerce.search.loadingSuggestions') }}
          </span>
        </div>
        <ul class="mt-2.5 divide-y divide-neutral-100 border-y border-neutral-100">
          <li
            v-for="(product, index) in data.products"
            :key="product.id || product.slug"
          >
            <NuxtLink
              :id="`predictive-option-${queryCount + index}`"
              :to="localePath(`/product/${product.slug}`)"
              class="flex items-center gap-3.5 py-3 transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
              :class="activeIndex === queryCount + index ? 'bg-neutral-100 px-2 -mx-2' : ''"
              :data-predictive-product="product.slug"
              @click="emit('navigate')"
            >
              <div class="size-14 shrink-0 overflow-hidden bg-neutral-100">
                <NuxtImg
                  v-if="product.image"
                  :src="product.image"
                  :alt="product.title"
                  width="56"
                  height="56"
                  class="size-full object-contain"
                />
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-neutral-900">{{ product.title }}</p>
                <div class="mt-0.5 flex items-center gap-2 text-xs text-neutral-600">
                  <span>{{ format(product.price, product.currency) }}</span>
                  <span
                    v-if="product.originalPrice && product.originalPrice > product.price"
                    class="text-neutral-400 line-through"
                  >
                    {{ format(product.originalPrice, product.currency) }}
                  </span>
                  <span
                    v-if="!product.available"
                    class="bg-neutral-200 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-neutral-700"
                  >
                    {{ $t('commerce.product.soldOut') }}
                  </span>
                </div>
              </div>
              <UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-neutral-400" aria-hidden="true" />
            </NuxtLink>
          </li>
        </ul>
      </div>

      <div v-if="data.collections.length">
        <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">
          {{ $t('commerce.search.matchingCollections') }}
        </h2>
        <div class="mt-2.5 flex flex-wrap gap-2">
          <NuxtLink
            v-for="(collection, index) in data.collections"
            :id="`predictive-option-${queryCount + productCount + index}`"
            :key="collection.id || collection.handle"
            :to="localePath(`/collections/${collection.handle}`)"
            class="inline-flex min-h-10 items-center gap-2 border px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
            :class="activeIndex === queryCount + productCount + index
              ? 'border-neutral-950 bg-neutral-950 text-white'
              : 'border-neutral-200 bg-white text-neutral-800 hover:border-neutral-950'"
            :data-predictive-collection="collection.handle"
            @click="emit('navigate')"
          >
            <span>{{ collection.title }}</span>
            <UIcon name="i-lucide-arrow-up-right" class="size-3.5 opacity-70" aria-hidden="true" />
          </NuxtLink>
        </div>
      </div>

      <div v-if="data.articles.length">
        <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">
          {{ $t('commerce.search.matchingArticles') }}
        </h2>
        <ul class="mt-2.5 space-y-1">
          <li
            v-for="(article, index) in data.articles"
            :key="article.id || article.handle"
          >
            <NuxtLink
              :id="`predictive-option-${queryCount + productCount + collectionCount + index}`"
              :to="localePath(`/blog/${article.handle}`)"
              class="flex items-center justify-between gap-3 py-2 text-sm text-neutral-800 transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
              :class="activeIndex === queryCount + productCount + collectionCount + index ? 'bg-neutral-100 px-2 -mx-2 font-medium' : ''"
              :data-predictive-article="article.handle"
              @click="emit('navigate')"
            >
              <span class="truncate">{{ article.title }}</span>
              <UIcon name="i-lucide-arrow-right" class="size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
            </NuxtLink>
          </li>
        </ul>
      </div>

      <div class="pt-1">
        <UButton
          type="submit"
          color="neutral"
          variant="outline"
          block
          data-predictive-view-all="true"
        >
          {{ $t('commerce.search.viewAllResults', { query: query.trim() }) }}
        </UButton>
      </div>
    </div>

    <div
      v-else
      class="py-6 text-center text-sm text-neutral-600"
      data-predictive-empty="true"
    >
      <p>{{ $t('commerce.search.noSuggestions', { query: query.trim() }) }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { PredictiveSearchResult } from '~~/types/search'

const props = defineProps<{
  query: string
  data: PredictiveSearchResult
  pending: boolean
  error: string
  activeIndex: number
}>()

const emit = defineEmits<{
  selectQuery: [keyword: string]
  navigate: []
  retry: []
}>()

const localePath = useLocalePath()
const { format } = useCurrency()

const queryCount = computed(() => props.data.queries.length)
const productCount = computed(() => props.data.products.length)
const collectionCount = computed(() => props.data.collections.length)
const hasAnyResults = computed(() =>
  queryCount.value > 0
  || productCount.value > 0
  || collectionCount.value > 0
  || props.data.articles.length > 0,
)
</script>
