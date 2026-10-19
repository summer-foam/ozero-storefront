<template>
  <div v-if="category">
    <CollectionHeader
      :title="title"
      :description="category?.description"
      :count="totalCount"
      :breadcrumb="breadcrumbItems"
      :banner="banner"
    />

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
            :title="$t('copy.somethingWentWrong_x0ig66')"
            description="We couldn't load this collection. Please try again."
          >
            <template #actions>
              <UButton color="neutral" label="Retry" @click="() => refresh()" />
            </template>
          </ErrorState>

          <EmptyState
            v-else-if="!pending && !products.length"
            icon="i-lucide-package-search"
            :title="$t('commerce.product.noProducts')"
            description="Try removing a filter or widening your price range."
          />

          <template v-else>
            <CollectionGrid contain-images :products="products" :loading="pending || loadingMore" :columns="filtersVisible ? 3 : 4" :analytics-list="pending ? undefined : { id: `collection:${slug}`, name: 'Collection' }" />
            <LoadMoreButton
              :shown="products.length"
              :total="totalCount"
              :has-more="hasMore"
              :loading="loadingMore"
              :error="loadMoreError"
              @load="loadMore"
            />
          </template>
        </div>
      </div>
    </section>

    <!-- Mobile filters slide-over -->
    <USlideover v-model:open="mobileFiltersOpen" :title="$t('commerce.collection.filterSort')" side="right">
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
          @click="closeMobileFilters"
        />
      </template>
    </USlideover>
  </div>

  <div v-else-if="error" class="container py-16">
    <ErrorState
      :title="$t('copy.somethingWentWrong_x0ig66')"
      description="We couldn't load this collection. Please try again."
    >
      <template #actions>
        <UButton color="neutral" label="Retry" @click="() => refresh()" />
      </template>
    </ErrorState>
  </div>
</template>

<script setup lang="ts">
import { buildBreadcrumbSchema } from '~~/utils/schema'
import { filtersToQuery } from '~~/utils/collection-filters'

const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { category, spec, filters, products, totalCount, pageCount, banner, hasMore, pending, loadingMore, loadMoreError, error, refresh, update, loadMore }
  = await useCollection(slug)

let redirectingPage = false

async function enforceCollectionRoute() {
  if (pending.value || error.value) return

  if (!category.value) {
    const notFound = createError({ statusCode: 404, statusMessage: 'Collection not found' })
    if (import.meta.client) showError(notFound)
    else throw notFound
    return
  }

  const lastPage = Math.max(pageCount.value, 1)
  if (filters.value.page <= lastPage || redirectingPage) return

  redirectingPage = true
  try {
    await navigateTo({
      path: route.path,
      query: filtersToQuery({ ...filters.value, page: lastPage }),
    }, { replace: true, redirectCode: 302 })
  } finally {
    redirectingPage = false
  }
}

await enforceCollectionRoute()

watch(
  [category, pageCount, pending, error, () => filters.value.page],
  () => { void enforceCollectionRoute() },
)

const filtersVisible = useCookie<boolean>('plp-filters-visible', { default: () => true })
const mobileFiltersOpen = ref(false)

function closeMobileFilters() {
  mobileFiltersOpen.value = false
}

// Title: prefer the resolved category name, fall back to a humanised slug.
const title = computed(() =>
  category.value?.title || slug.value.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
)

const { siteUrl } = useRuntimeConfig().public
const localePath = useLocalePath()
const { t } = useI18n()
const baseUrl = computed(() => String(siteUrl).replace(/\/$/, ''))
const collectionUrl = computed(() => `${baseUrl.value}${localePath(`/collections/${slug.value}`)}`)
const pageUrl = (page: number) => page > 1 ? `${collectionUrl.value}?page=${page}` : collectionUrl.value
const canonicalUrl = computed(() => pageUrl(filters.value.page))

const breadcrumbItems = computed(() => [
  { label: t('common.nav.home'), to: localePath('/') },
  { label: title.value },
])

// title is left bare — @nuxtjs/seo's titleTemplate appends "| OZERO".
useSeoMeta({
  title: () => title.value,
  description: () => t('commerce.collection.seoDescription', { title: title.value }),
})

useHead(() => {
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: t('common.nav.home'), url: `${baseUrl.value}${localePath('/')}` },
    { name: title.value, url: collectionUrl.value },
  ])
  const links: { rel: string; href: string }[] = [
    // Filters/sort are excluded, while pagination remains self-referencing.
    { rel: 'canonical', href: canonicalUrl.value },
  ]
  if (filters.value.page > 1) {
    links.push({ rel: 'prev', href: pageUrl(filters.value.page - 1) })
  }
  if (filters.value.page < pageCount.value) {
    links.push({ rel: 'next', href: pageUrl(filters.value.page + 1) })
  }
  return {
    link: links,
    script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(breadcrumbSchema) }],
  }
})
</script>
