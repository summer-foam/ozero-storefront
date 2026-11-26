<template>
  <main v-if="post" class="bg-white text-neutral-950">
    <article class="container max-w-4xl py-10 md:py-16">
      <Breadcrumb :items="breadcrumbItems" class="mb-6" />

      <header>
        <p v-if="post.tag" class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">
          {{ post.tag }}
        </p>
        <h1 class="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
          {{ post.title }}
        </h1>
        <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
          <span v-if="post.author">{{ post.author }}</span>
          <time v-if="post.publishedAt" :datetime="post.publishedIso">{{ post.publishedAt }}</time>
        </div>
      </header>

      <div v-if="post.coverImage" class="mt-8 overflow-hidden bg-neutral-100">
        <NuxtImg
          :src="post.coverImage"
          :alt="post.coverAlt || post.title"
          class="aspect-[16/9] w-full object-cover"
          sizes="sm:100vw lg:896px"
          preload
        />
      </div>

      <!-- eslint-disable-next-line vue/no-v-html -- sanitized server-side in shopify-blog.adapter.ts -->
      <div class="blog-article-content mt-10 space-y-5 text-base leading-8 text-neutral-700" v-html="post.content" />

      <footer class="mt-14 border-t border-neutral-200 pt-8">
        <NuxtLinkLocale
          to="/blog"
          class="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-900 underline underline-offset-4 hover:text-neutral-600"
        >
          <UIcon name="i-lucide-arrow-left" class="size-4" aria-hidden="true" />
          {{ $t('content.blog.backToBlog') }}
        </NuxtLinkLocale>
      </footer>
    </article>
  </main>
</template>

<script setup lang="ts">
import { buildArticleSchema, buildBreadcrumbSchema } from '~~/utils/schema'

const route = useRoute()
const slug = computed(() => String(route.params.slug ?? '').trim())
const { t } = useI18n()
const localePath = useLocalePath()
const baseUrl = computed(() => String(useRuntimeConfig().public.siteUrl).replace(/\/$/, ''))
const canonicalUrl = computed(() => `${baseUrl.value}${localePath(`/blog/${slug.value}`)}`)

const { post } = await useBlogPost(slug)
if (!post.value) {
  throw createError({ statusCode: 404, statusMessage: 'Article not found', fatal: true })
}

const breadcrumbItems = computed(() => [
  { label: t('common.nav.home'), to: localePath('/') },
  { label: t('content.pages.blog'), to: localePath('/blog') },
  { label: post.value?.title ?? '' },
])

useSeoMeta({
  title: () => post.value?.seoTitle || post.value?.title || t('content.pages.blog'),
  description: () => post.value?.seoDescription || post.value?.excerpt || t('content.blog.description'),
  ogTitle: () => post.value?.seoTitle || post.value?.title || t('content.pages.blog'),
  ogDescription: () => post.value?.seoDescription || post.value?.excerpt || t('content.blog.description'),
  ogImage: () => post.value?.coverImage,
  ogUrl: () => canonicalUrl.value,
})

useHead(() => {
  if (!post.value) return {}
  const articleSchema = buildArticleSchema({
    headline: post.value.title,
    description: post.value.seoDescription || post.value.excerpt,
    image: post.value.coverImage,
    datePublished: post.value.publishedIso,
    authorName: post.value.author,
    publisherName: 'OZERO',
    url: canonicalUrl.value,
  })
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: t('common.nav.home'), url: `${baseUrl.value}${localePath('/')}` },
    { name: t('content.pages.blog'), url: `${baseUrl.value}${localePath('/blog')}` },
    { name: post.value.title, url: canonicalUrl.value },
  ])
  return {
    meta: [{ property: 'og:type', content: 'article' }],
    link: [{ rel: 'canonical', href: canonicalUrl.value }],
    script: [
      { key: 'article-schema', type: 'application/ld+json', innerHTML: JSON.stringify(articleSchema).replace(/</g, '\\u003c') },
      { key: 'article-breadcrumb', type: 'application/ld+json', innerHTML: JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c') },
    ],
  }
})
</script>

<style scoped>
.blog-article-content :deep(h2) {
  margin-top: 2rem;
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.3;
  color: #0a0a0a;
}
.blog-article-content :deep(h3) {
  margin-top: 1.5rem;
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1.4;
  color: #0a0a0a;
}
.blog-article-content :deep(ul),
.blog-article-content :deep(ol) {
  padding-left: 1.5rem;
}
.blog-article-content :deep(ul) {
  list-style-type: disc;
}
.blog-article-content :deep(ol) {
  list-style-type: decimal;
}
.blog-article-content :deep(a) {
  color: #0a0a0a;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.blog-article-content :deep(blockquote) {
  border-left: 2px solid #d4d4d4;
  padding-left: 1rem;
  color: #525252;
}
.blog-article-content :deep(img) {
  margin-block: 1.5rem;
  max-width: 100%;
  height: auto;
}
</style>
