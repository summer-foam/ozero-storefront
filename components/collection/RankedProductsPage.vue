<template>
  <div>
    <CollectionHeader
      :title="title"
      :description="description"
      :count="totalCount"
      :breadcrumb="breadcrumbItems"
    />

    <section class="container py-8">
      <ErrorState
        v-if="error"
        :title="$t('copy.somethingWentWrong_x0ig66')"
        :description="$t('content.rankings.loadError')"
      >
        <template #actions>
          <UButton color="neutral" :label="$t('content.status.retry')" @click="() => refresh()" />
        </template>
      </ErrorState>

      <EmptyState
        v-else-if="!pending && !products.length"
        icon="i-lucide-package-search"
        :title="$t('commerce.product.noProducts')"
        :description="$t('content.rankings.empty')"
      />

      <template v-else>
        <CollectionGrid
          contain-images
          :products="products"
          :loading="pending || loadingMore"
          :analytics-list="pending ? undefined : { id: `ranking:${kind}`, name: title }"
        />
        <LoadMoreButton
          :shown="products.length"
          :total="totalCount"
          :has-more="hasMore"
          :loading="loadingMore"
          :error="loadMoreError"
          @load="loadMore"
        />
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { RankedProductKind } from '~~/utils/ranked-products'
import { buildBreadcrumbSchema } from '~~/utils/schema'

const props = defineProps<{ kind: RankedProductKind }>()
const route = useRoute()
const localePath = useLocalePath()
const { t } = useI18n()
const { siteUrl } = useRuntimeConfig().public
const { products, totalCount, hasMore, pending, loadingMore, loadMoreError, error, refresh, loadMore }
  = await useRankedProducts(props.kind)

const copy = {
  'best-sellers': { title: 'content.home.bestSellers', description: 'content.rankings.bestSellersDescription' },
  'new-arrivals': { title: 'content.home.newArrivals', description: 'content.rankings.newArrivalsDescription' },
  'only-at-ozero': { title: 'content.home.onlyAtOzero', description: 'content.rankings.onlyAtOzeroDescription' },
}
const title = computed(() => t(copy[props.kind].title))
const description = computed(() => t(copy[props.kind].description))
const page = computed(() => {
  const raw = Array.isArray(route.query.page) ? route.query.page[0] : route.query.page
  const value = Number(raw)
  return Number.isInteger(value) && value > 0 ? value : 1
})
const baseUrl = computed(() => String(siteUrl).replace(/\/$/, ''))
const rankingPath = computed(() => localePath(`/${props.kind}`))
const pageUrl = (value: number) => `${baseUrl.value}${rankingPath.value}${value > 1 ? `?page=${value}` : ''}`
const canonicalUrl = computed(() => pageUrl(page.value))
const breadcrumbItems = computed(() => [
  { label: t('common.nav.home'), to: localePath('/') },
  { label: title.value },
])

useSeoMeta({
  title: () => title.value,
  description: () => description.value,
  ogTitle: () => title.value,
  ogDescription: () => description.value,
})

useHead(() => {
  const links: { rel: string; href: string }[] = [{ rel: 'canonical', href: canonicalUrl.value }]
  if (page.value > 1) links.push({ rel: 'prev', href: pageUrl(page.value - 1) })
  if (hasMore.value) links.push({ rel: 'next', href: pageUrl(page.value + 1) })
  return {
    link: links,
    script: [{
      type: 'application/ld+json',
      innerHTML: JSON.stringify(buildBreadcrumbSchema([
        { name: t('common.nav.home'), url: `${baseUrl.value}${localePath('/')}` },
        { name: title.value, url: `${baseUrl.value}${rankingPath.value}` },
      ])),
    }],
  }
})
</script>
