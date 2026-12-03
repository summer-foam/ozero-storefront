<template>
  <main class="container max-w-6xl py-10 text-neutral-950 md:py-16">
    <header class="mb-6 bg-[#f7f7f7] px-5 py-8 md:mb-8 md:px-10 md:py-10">
      <h1 class="text-4xl font-medium tracking-tight md:text-6xl">{{ $t('content.blog.title') }}</h1>
      <p class="mt-5 max-w-xl text-base leading-relaxed md:text-lg">{{ $t('content.blog.intro') }}</p>
    </header>
    <div v-if="locale !== 'en'" class="bg-neutral-100 p-8">
      <p>{{ $t('content.blog.englishNotice') }}</p>
      <NuxtLink to="/blog" hreflang="en" class="mt-4 inline-block underline">{{ $t('content.blog.readEnglish') }}</NuxtLink>
    </div>
    <template v-else>
      <nav :aria-label="$t('content.blog.categoryNav')" class="mb-8 flex flex-wrap gap-x-6 gap-y-1 md:mb-10 md:gap-x-8">
        <NuxtLink v-for="item in categories" :key="item.value" :to="{ path: '/blog', query: item.value ? { category: item.value } : {} }" :aria-current="category === item.value ? 'page' : undefined" class="inline-flex min-h-11 items-center text-sm decoration-brand decoration-2 underline-offset-8 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950" :class="category === item.value ? 'font-semibold underline' : 'text-neutral-600'">{{ item.label }}</NuxtLink>
      </nav>
      <ContentStatus v-if="pending || error" :pending="pending" :error="Boolean(error)" @retry="refresh()" />
      <div v-else-if="!data?.posts.length" class="bg-neutral-100 px-6 py-12 md:px-10">
        <p role="status">{{ $t('content.blog.empty') }}</p>
        <NuxtLink v-if="category" to="/blog" class="mt-5 inline-flex min-h-11 items-center underline underline-offset-4">{{ $t('content.blog.all') }}</NuxtLink>
      </div>
      <div v-else class="grid gap-x-8 gap-y-12 md:grid-cols-2 md:gap-y-16">
        <BlogCard v-for="post in data.posts" :key="post.id" :post="post" heading-tag="h2" />
      </div>
      <nav v-if="data && !error && !pending" :aria-label="$t('content.blog.paginationNav')" class="mt-12 flex justify-between gap-6">
        <NuxtLink v-if="data.pageInfo.hasPreviousPage" :to="pageLink('before', data.pageInfo.startCursor)" class="bg-neutral-100 px-6 py-3">{{ $t('content.blog.previous') }}</NuxtLink>
        <NuxtLink v-if="data.pageInfo.hasNextPage" :to="pageLink('after', data.pageInfo.endCursor)" class="ml-auto bg-neutral-950 px-6 py-3 text-white">{{ $t('content.blog.next') }}</NuxtLink>
      </nav>
    </template>
  </main>
</template>

<script setup lang="ts">
import type { BlogQuery, BlogCategory } from '~~/types/blog'
const route = useRoute()
const { locale, t } = useI18n()
const runtime = useRuntimeConfig()
const category = computed(() => typeof route.query.category === 'string' ? route.query.category : '')
const categories = computed(() => [{ value: '', label: t('content.blog.all') }, ...['buying-guides', 'care', 'stories'].map(value => ({ value, label: t(`content.blog.categories.${value}`) }))])
const query = computed<BlogQuery>(() => ({
  ...(route.query.category !== undefined ? { category: route.query.category as BlogCategory } : {}),
  ...(route.query.after !== undefined ? { after: route.query.after as string } : {}),
  ...(route.query.before !== undefined ? { before: route.query.before as string } : {}),
}))
const { data, pending, error, refresh } = await useBlogPosts(query)
if (import.meta.server && locale.value === 'en' && error.value) setResponseStatus(error.value.statusCode || 502)
function pageLink(direction: 'before' | 'after', cursor: string | null) {
  return { path: '/blog', query: { ...(category.value ? { category: category.value } : {}), [direction]: cursor ?? '' } }
}
const canonical = computed(() => {
  const url = new URL(route.path, runtime.public.siteUrl)
  for (const key of ['category', 'after', 'before'] as const) if (typeof route.query[key] === 'string') url.searchParams.set(key, route.query[key])
  return url.href
})
useSeoMeta({ title: 'OZERO Journal — Guides & Stories', description: () => t('content.blog.intro'), ogTitle: 'OZERO Journal', ogDescription: () => t('content.blog.intro'), ogUrl: canonical, robots: () => category.value || error.value || locale.value !== 'en' ? 'noindex, follow' : 'index, follow' })
useHead(() => ({
  link: [{ rel: 'canonical', href: canonical.value }],
  script: locale.value === 'en' ? [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t('common.header.home'), item: new URL('/', runtime.public.siteUrl).href },
        { '@type': 'ListItem', position: 2, name: t('content.blog.title'), item: canonical.value },
      ],
    }).replace(/</g, '\\u003c'),
  }] : [],
}))
</script>
