<template>
  <!-- Content/brand close: more generous vertical rhythm (py-20 md:py-28) than the
       denser product/grid sections (py-16 md:py-24) so the editorial ending reads as
       a calm pause rather than another shopping row. -->
  <section class="container py-20 md:py-28">
    <div class="mb-8 flex items-end justify-between">
      <h2 class="text-2xl font-bold tracking-tight md:text-3xl">{{ $t('content.home.storiesGuides') }}</h2>
      <NuxtLinkLocale class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline" to="/blog" :aria-label="$t('copy.readAllStoriesAndGuides_1j9bv3z')">{{ $t('content.home.allArticles') }}</NuxtLinkLocale>
    </div>
    <div class="grid grid-cols-1 gap-6 sm:grid-cols-3">
      <BlogCard v-for="post in posts" :key="post.id" :post="post" />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { BlogPostSummary } from '~~/types/blog'

defineProps<{
  posts: BlogPostSummary[]
}>()
</script>
