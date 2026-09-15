<template>
  <main class="container py-8 sm:py-12">
    <Breadcrumb :items="breadcrumbItems" />

    <header class="max-w-2xl pb-10 pt-8 sm:pb-14">
      <p class="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">{{ $t('commerce.collection.collections') }}</p>
      <h1 class="mt-3 text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl">{{ $t('commerce.collection.shopByCategory') }}</h1>
      <p class="mt-4 text-base leading-relaxed text-neutral-600">
        {{ $t('copy.findGlovesDesignedForColdWeatherTrainingWork_1h5d5d2') }}
      </p>
    </header>

    <div v-if="pending" class="grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-4" role="status" :aria-label="$t('copy.loadingCollections_8v2l9y')">
      <div v-for="n in 4" :key="n" class="border-t border-neutral-300 pt-4">
        <SkeletonBlock class="aspect-[4/3] w-full" />
        <SkeletonBlock class="mt-4 h-5 w-2/3" />
        <SkeletonBlock class="mt-2 h-3 w-1/3" />
      </div>
    </div>

    <ErrorState
      v-else-if="error"
      :title="$t('copy.collectionsUnavailable_3dakd8')"
      description="We couldn't load the category list. Please try again."
    >
      <template #actions>
        <UButton color="neutral" label="Retry" @click="() => refresh()" />
      </template>
    </ErrorState>

    <EmptyState
      v-else-if="!categories.length"
      icon="i-lucide-layout-grid"
      :title="$t('copy.noCollectionsAvailable_oie1c')"
      description="Please check back soon."
    />

    <CollectionIndexGrid v-else :categories="categories" />
  </main>
</template>

<script setup lang="ts">
import { buildBreadcrumbSchema } from '~~/utils/schema'

const { categories, pending, error, refresh } = await useCollectionsIndex()
const { siteUrl } = useRuntimeConfig().public
const localePath = useLocalePath()
const { t } = useI18n()
const baseUrl = String(siteUrl).replace(/\/$/, '')
const canonicalUrl = computed(() => `${baseUrl}${localePath('/collections/all')}`)
const breadcrumbItems = computed(() => [
  { label: t('common.nav.home'), to: localePath('/') },
  { label: t('commerce.collection.collections') },
])

useSeoMeta({
  title: () => t('commerce.collection.shopByCategory'),
  description: () => t('commerce.collection.seoDescription', { title: t('commerce.collection.collections') }),
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify(buildBreadcrumbSchema([
      { name: t('common.nav.home'), url: `${baseUrl}${localePath('/')}` },
      { name: t('commerce.collection.collections'), url: canonicalUrl.value },
    ])),
  }],
}))
</script>
