<template>
  <section class="container py-16">
    <div class="mb-8 flex items-baseline justify-between">
      <h2 class="text-xl font-bold tracking-tight">Stories & Guides</h2>
      <NuxtLink class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline" to="/blog">All Articles</NuxtLink>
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
