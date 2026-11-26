<template>
  <main class="bg-white text-neutral-950">
    <section class="container py-10 md:py-16">
      <Breadcrumb :items="breadcrumbItems" class="mb-6" />

      <header class="max-w-2xl">
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('content.pages.blog') }}</p>
        <h1 class="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{{ $t('content.home.storiesGuides') }}</h1>
        <p class="mt-4 text-sm leading-7 text-neutral-600">{{ $t('content.blog.description') }}</p>
      </header>

      <div v-if="tags.length" class="mt-8 flex flex-wrap gap-2">
        <button
          type="button"
          class="border px-3.5 py-1.5 text-xs uppercase tracking-[0.1em] transition-colors"
          :class="!selectedTag ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-300 text-neutral-700 hover:border-neutral-950'"
          @click="selectedTag = ''"
        >
          {{ $t('content.blog.allTopics') }}
        </button>
        <button
          v-for="tag in tags"
          :key="tag"
          type="button"
          class="border px-3.5 py-1.5 text-xs uppercase tracking-[0.1em] transition-colors"
          :class="selectedTag === tag ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-300 text-neutral-700 hover:border-neutral-950'"
          @click="selectedTag = tag"
        >
          {{ tag }}
        </button>
      </div>

      <ContentStatus v-if="error || pending" class="mt-10" :error="Boolean(error)" :pending="pending" @retry="refresh()" />

      <div v-else-if="filteredPosts.length" class="mt-10">
        <div class="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          <BlogCard v-for="post in filteredPosts" :key="post.id" :post="post" />
        </div>

        <div v-if="hasMore" class="mt-12 text-center">
          <UButton color="neutral" variant="outline" :loading="loadingMore" @click="loadMore">
            {{ $t('commerce.collection.loadMore') }}
          </UButton>
          <p v-if="loadMoreError" role="alert" class="mt-3 text-xs text-red-600">
            {{ $t('content.status.error') }}
          </p>
        </div>
      </div>

      <div v-else class="mt-12 border border-neutral-200 px-6 py-12 text-center">
        <p class="text-sm text-neutral-600">{{ $t('content.blog.empty') }}</p>
        <div class="mt-6">
          <UButton color="neutral" :to="localePath('/collections/all')">
            {{ $t('content.home.shopAll') }}
          </UButton>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { buildBreadcrumbSchema } from '~~/utils/schema'

const { t } = useI18n()
const localePath = useLocalePath()
const baseUrl = computed(() => String(useRuntimeConfig().public.siteUrl).replace(/\/$/, ''))
const canonicalUrl = computed(() => `${baseUrl.value}${localePath('/blog')}`)

const { posts, hasMore, pending, error, loadingMore, loadMoreError, loadMore, refresh } = await useBlogPosts(12)
const selectedTag = ref('')

const tags = computed(() => {
  const unique = new Set<string>()
  for (const post of posts.value) {
    if (post.tag) unique.add(post.tag)
  }
  return [...unique]
})

const filteredPosts = computed(() =>
  selectedTag.value
    ? posts.value.filter(post => post.tag === selectedTag.value || post.tags?.includes(selectedTag.value))
    : posts.value,
)

const breadcrumbItems = computed(() => [
  { label: t('common.nav.home'), to: localePath('/') },
  { label: t('content.pages.blog') },
])

useSeoMeta({
  title: () => t('content.home.storiesGuides'),
  description: () => t('content.blog.description'),
  ogTitle: () => t('content.home.storiesGuides'),
  ogDescription: () => t('content.blog.description'),
  ogUrl: () => canonicalUrl.value,
  robots: () => (posts.value.length > 0 ? undefined : 'noindex, follow'),
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: [{
    key: 'blog-breadcrumb',
    type: 'application/ld+json',
    innerHTML: JSON.stringify(buildBreadcrumbSchema([
      { name: t('common.nav.home'), url: `${baseUrl.value}${localePath('/')}` },
      { name: t('content.pages.blog'), url: canonicalUrl.value },
    ])).replace(/</g, '\\u003c'),
  }],
}))
</script>
