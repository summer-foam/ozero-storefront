<template>
  <div>
    <CollectionHeader
      :title="title"
      :description="category?.description"
      :count="totalCount"
      :breadcrumb="breadcrumbItems"
    />
    <!-- TODO(backend): CollectionHeader supports banner, but GetCategroys has no banner field yet;
         pass :banner="..." here once the backend provides a category banner. -->

    <section class="container py-8">
      <CollectionToolbar
        :count="totalCount"
        :sort="filters.sort"
        :filters-visible="filtersVisible"
        @update:sort="s => update({ sort: s })"
        @open-filters="mobileFiltersOpen = true"
        @toggle-filters="filtersVisible = !filtersVisible"
      />

      <div
        class="mt-8 lg:grid lg:transition-[grid-template-columns,gap] lg:duration-300 lg:ease-in-out"
        :class="filtersVisible ? 'lg:grid-cols-[16rem_1fr] lg:gap-8' : 'lg:grid-cols-[0rem_1fr] lg:gap-0'"
      >
        <!-- Desktop filter sidebar -->
        <aside class="hidden overflow-hidden lg:block">
          <div class="w-64">
            <CollectionFilters
              id-prefix="desktop-collection-filters"
              :facets="spec.facets"
              :max-price="spec.maxPrice"
              :filters="filters"
              :disabled="pending"
              @update="update"
            />
          </div>
        </aside>

        <!-- Results -->
        <div>
          <ErrorState
            v-if="error"
            title="Something went wrong"
            description="We couldn't load this collection. Please try again."
          >
            <template #actions>
              <UButton color="neutral" label="Retry" @click="() => refresh()" />
            </template>
          </ErrorState>

          <EmptyState
            v-else-if="!pending && !products.length"
            icon="i-lucide-package-search"
            title="No products found"
            description="Try removing a filter or widening your price range."
          />

          <template v-else>
            <CollectionGrid :products="products" :loading="pending" :columns="filtersVisible ? 3 : 4" />
            <LoadMoreButton
              :shown="products.length"
              :total="totalCount"
              :has-more="hasMore"
              :loading="pending"
              @load="loadMore"
            />
          </template>
        </div>
      </div>
    </section>

    <!-- Mobile filters slide-over -->
    <USlideover v-model:open="mobileFiltersOpen" title="Filter & Sort" side="right">
      <template #body>
        <CollectionFilters
          id-prefix="mobile-collection-filters"
          :facets="spec.facets"
          :max-price="spec.maxPrice"
          :filters="filters"
          :sort="filters.sort"
          :disabled="pending"
          show-sort
          @update="update"
          @update:sort="s => update({ sort: s })"
        />
      </template>
      <template #footer>
        <UButton
          block
          size="lg"
          color="neutral"
          :loading="pending"
          :label="`VIEW ITEMS (${totalCount})`"
          @click="mobileFiltersOpen = false"
        />
      </template>
    </USlideover>
  </div>
</template>

<script setup lang="ts">
import { buildBreadcrumbSchema } from '~~/utils/schema'

const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { category, spec, filters, products, totalCount, pageCount, hasMore, pending, error, refresh, update, loadMore }
  = useCollection(slug)

const filtersVisible = useCookie<boolean>('plp-filters-visible', { default: () => true })
const mobileFiltersOpen = ref(false)

// Title: prefer the resolved category name, fall back to a humanised slug.
const title = computed(() =>
  category.value?.title || slug.value.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
)

const { siteUrl } = useRuntimeConfig().public
const baseUrl = computed(() => String(siteUrl).replace(/\/$/, ''))
const canonicalUrl = computed(() => `${baseUrl.value}/collections/${slug.value}`)

const breadcrumbItems = computed(() => [
  { label: 'Home', to: '/' },
  { label: 'Collections', to: '/collections' },
  { label: title.value },
])

// title is left bare — @nuxtjs/seo's titleTemplate appends "| OZERO".
useSeoMeta({
  title: () => title.value,
  description: () => `Shop ${title.value} from OZERO — premium gloves built for performance.`,
})

useHead(() => {
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Home', url: `${baseUrl.value}/` },
    { name: 'Collections', url: `${baseUrl.value}/collections` },
    { name: title.value, url: canonicalUrl.value },
  ])
  const links: { rel: string; href: string }[] = [
    // Canonical excludes filter/page query so paginated/filtered views consolidate.
    { rel: 'canonical', href: canonicalUrl.value },
  ]
  if (filters.value.page > 1) {
    links.push({ rel: 'prev', href: `${canonicalUrl.value}?page=${filters.value.page - 1}` })
  }
  if (filters.value.page < pageCount.value) {
    links.push({ rel: 'next', href: `${canonicalUrl.value}?page=${filters.value.page + 1}` })
  }
  return {
    link: links,
    script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(breadcrumbSchema) }],
  }
})
</script>
