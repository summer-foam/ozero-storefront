<template>
  <main class="container py-8 sm:py-12">
    <Breadcrumb :items="breadcrumbItems" />

    <header class="max-w-2xl pb-10 pt-8 sm:pb-14">
      <p class="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">Collections</p>
      <h1 class="mt-3 text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl">Shop by category</h1>
      <p class="mt-4 text-base leading-relaxed text-neutral-600">
        Find gloves designed for cold weather, training, work and everyday use.
      </p>
    </header>

    <div v-if="pending" class="grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-label="Loading collections">
      <div v-for="n in 4" :key="n" class="border-t border-neutral-300 pt-4">
        <SkeletonBlock class="aspect-[4/3] w-full" />
        <SkeletonBlock class="mt-4 h-5 w-2/3" />
        <SkeletonBlock class="mt-2 h-3 w-1/3" />
      </div>
    </div>

    <ErrorState
      v-else-if="error"
      title="Collections unavailable"
      description="We couldn't load the category list. Please try again."
    >
      <template #actions>
        <UButton color="neutral" label="Retry" @click="() => refresh()" />
      </template>
    </ErrorState>

    <EmptyState
      v-else-if="!categories.length"
      icon="i-lucide-layout-grid"
      title="No collections available"
      description="Please check back soon."
    />

    <CollectionIndexGrid v-else :categories="categories" />
  </main>
</template>

<script setup lang="ts">
import { buildBreadcrumbSchema } from '~~/utils/schema'

const { categories, pending, error, refresh } = await useCollectionsIndex()
const { siteUrl } = useRuntimeConfig().public
const canonicalUrl = `${String(siteUrl).replace(/\/$/, '')}/collections/all`
const breadcrumbItems = [
  { label: 'Home', to: '/' },
  { label: 'Collections' },
]

useSeoMeta({
  title: 'Shop All Collections',
  description: 'Browse every OZERO glove collection for winter, sport, work and everyday use.',
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify(buildBreadcrumbSchema([
      { name: 'Home', url: `${String(siteUrl).replace(/\/$/, '')}/` },
      { name: 'Collections', url: canonicalUrl },
    ])),
  }],
})
</script>
