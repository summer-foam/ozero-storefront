<template>
  <NuxtLinkLocale class="group block min-w-0 text-neutral-950 [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-neutral-950" :to="`/blog/${post.slug}`">
    <div v-if="post.coverImage" class="mb-5 aspect-[3/2] overflow-hidden bg-neutral-100">
      <NuxtImg
        :src="post.coverImage"
        alt=""
        sizes="sm:100vw md:50vw lg:560px"
        loading="lazy"
        class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
      />
    </div>
    <component :is="headingTag" class="text-xl font-medium leading-snug tracking-tight decoration-1 underline-offset-4 group-hover:underline md:text-2xl">{{ post.title }}</component>
    <p v-if="post.tag || post.publishedAt" class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-600">
      <span v-if="post.tag">{{ categoryLabel }}</span>
      <span v-if="post.tag && post.publishedAt" aria-hidden="true">·</span>
      <time v-if="post.publishedAt" :datetime="post.publishedAt">{{ dateLabel }}</time>
    </p>
  </NuxtLinkLocale>
</template>

<script setup lang="ts">
import type { BlogPostSummary } from '~~/types/blog'

const props = withDefaults(defineProps<{
  post: BlogPostSummary
  headingTag?: 'h2' | 'h3'
}>(), { headingTag: 'h3' })
const { t, te, locale } = useI18n()
const categoryLabel = computed(() => te(`content.blog.categories.${props.post.tag}`) ? t(`content.blog.categories.${props.post.tag}`) : props.post.tag)
const dateLabel = computed(() => {
  const value = props.post.publishedAt ?? ''
  return Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value)) : value
})
</script>
