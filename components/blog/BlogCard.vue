<template>
  <NuxtLink class="group block" :to="`/blog/${post.slug}`">
    <div class="mb-4 aspect-video overflow-hidden bg-neutral-100" />
    <p v-if="post.tag" class="mb-1 text-xs uppercase tracking-[0.12em] text-neutral-400">{{ post.tag }}</p>
    <h3 class="mb-1 text-sm font-bold leading-snug group-hover:underline">{{ post.title }}</h3>
    <p v-if="post.publishedAt" class="text-xs text-neutral-400">{{ post.publishedAt }}</p>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { BlogPostSummary } from '~~/types/blog'

defineProps<{
  post: BlogPostSummary
}>()
</script>
