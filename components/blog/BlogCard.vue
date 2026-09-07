<template>
  <NuxtLinkLocale class="group block" :to="`/blog/${post.slug}`">
    <div class="mb-4 aspect-video overflow-hidden rounded-lg bg-neutral-100">
      <NuxtImg
        v-if="post.coverImage"
        :src="post.coverImage"
        :alt="post.title"
        class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
    </div>
    <p v-if="post.tag" class="mb-1 text-xs uppercase tracking-[0.12em] text-neutral-500">{{ post.tag }}</p>
    <h3 class="mb-1 text-sm font-bold leading-snug group-hover:underline">{{ post.title }}</h3>
    <p v-if="post.publishedAt" class="text-xs text-neutral-500">{{ post.publishedAt }}</p>
  </NuxtLinkLocale>
</template>

<script setup lang="ts">
import type { BlogPostSummary } from '~~/types/blog'

defineProps<{
  post: BlogPostSummary
}>()
</script>
