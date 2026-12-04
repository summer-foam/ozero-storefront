<template>
  <main class="container max-w-6xl py-8 text-neutral-950 md:py-12">
    <div v-if="locale !== 'en'" class="bg-neutral-100 p-8">
      <h1 class="text-3xl font-semibold">{{ $t('content.blog.title') }}</h1>
      <p class="mt-6">{{ $t('content.blog.englishNotice') }}</p>
      <NuxtLink :to="`/blog/${encodeURIComponent(slug)}`" hreflang="en" class="mt-4 inline-block underline">{{ $t('content.blog.readEnglish') }}</NuxtLink>
    </div>
    <div v-else-if="status === 'pending' || status === 'idle'" role="status" aria-live="polite" :aria-busy="true" class="py-12">{{ $t('content.status.loading') }}</div>
    <section v-else-if="error || !post" role="alert" class="py-12">
      <h1 class="text-3xl font-semibold">{{ $t(isNotFound ? 'content.blog.notFound' : 'content.blog.unavailable') }}</h1>
      <p class="mt-4">{{ $t(isNotFound ? 'content.blog.notFoundDescription' : 'content.status.error') }}</p>
      <button v-if="!isNotFound" type="button" class="mt-6 bg-neutral-950 px-6 py-3 text-white" @click="refresh()">{{ $t('content.status.retry') }}</button>
      <NuxtLink to="/blog" class="mt-6 block underline">{{ $t('content.blog.backToJournal') }}</NuxtLink>
    </section>
    <article v-else-if="post" lang="en" class="min-w-0 [overflow-wrap:anywhere]">
      <nav :aria-label="$t('content.blog.breadcrumb')" class="mx-auto mb-6 max-w-3xl text-sm"><NuxtLink to="/blog" class="inline-flex min-h-11 items-center underline underline-offset-4">{{ $t('content.blog.title') }}</NuxtLink></nav>
      <header class="mx-auto max-w-3xl">
        <h1 class="text-3xl font-medium leading-tight tracking-tight md:text-5xl">{{ post.title }}</h1>
        <p v-if="post.excerpt" class="mt-6 text-lg leading-relaxed md:text-xl">{{ post.excerpt }}</p>
        <p class="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-neutral-600"><span>{{ post.author }}</span><span aria-hidden="true">·</span><time :datetime="post.publishedAt">{{ formattedDate }}</time><span aria-hidden="true">·</span><span>{{ $t('content.blog.readingTime', { minutes: post.readingMinutes }) }}</span></p>
      </header>
      <NuxtImg v-if="post.coverImage" :src="post.coverImage" :alt="post.imageAlt" class="mt-10 aspect-[16/9] w-full object-cover" sizes="sm:100vw lg:1200px" preload />
      <div class="mx-auto mt-8 max-w-[720px] md:mt-12">
        <aside v-if="post.contents.length" class="mb-8 min-w-0 md:mb-10">
          <details :key="post.slug" class="bg-neutral-100 px-5 py-2 md:px-6">
            <summary class="cursor-pointer py-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-4">{{ $t('content.pages.contents') }}</summary>
            <nav :aria-label="$t('content.pages.contents')" class="mt-5 flex max-h-[50dvh] flex-col gap-4 overflow-y-auto [overflow-wrap:anywhere]">
              <a v-for="item in post.contents" :key="item.id" :href="`#${encodeURIComponent(item.id)}`" class="inline-flex min-h-11 items-center pb-2 text-sm leading-relaxed underline-offset-4 hover:underline">{{ item.title }}</a>
            </nav>
          </details>
        </aside>
        <BlogBody :nodes="post.body" />
      </div>
      <div class="mx-auto mt-10 max-w-[720px]"><button type="button" class="min-h-11 cursor-pointer bg-neutral-100 px-5 py-3 text-sm hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-4" @click="copyLink">{{ $t('content.blog.share') }}</button><p role="status" aria-live="polite" class="mt-3 text-sm">{{ copyFailed ? $t('content.blog.copyFailed') : copied ? $t('content.blog.copied') : '' }}</p></div>
      <section v-if="articleProducts.length" class="mx-auto mt-16 max-w-[720px] md:mt-20">
        <h2 class="text-2xl font-medium tracking-tight">{{ $t('content.blog.products') }}</h2>
        <div class="mt-6 grid gap-6" :class="articleProducts.length === 1 ? 'max-w-sm' : articleProducts.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'">
          <NuxtLink v-for="product in articleProducts" :key="product.id" :to="`/product/${product.slug}`" class="group grid grid-cols-[112px_minmax(0,1fr)] items-center gap-x-5 focus-visible:outline-2 focus-visible:outline-offset-4 sm:block" @click="selectArticleProduct(product.id)">
            <NuxtImg v-if="product.image" :src="product.image" alt="" class="aspect-square w-full bg-neutral-100 object-contain" sizes="sm:112px md:240px" loading="lazy" />
            <div class="min-w-0" :class="product.image ? 'sm:mt-4' : 'col-span-2'">
              <h3 class="font-medium group-hover:underline">{{ product.title }}</h3>
              <p v-if="product.priceLabel" class="mt-1.5 text-sm font-medium text-neutral-900">{{ product.priceLabel }}</p>
              <p class="mt-2 text-sm underline underline-offset-4">{{ $t('content.blog.viewProduct') }}</p>
            </div>
          </NuxtLink>
        </div>
      </section>
      <section v-if="related.length" class="mt-20">
        <h2 class="mb-8 text-2xl font-medium tracking-tight">{{ $t('content.blog.related') }}</h2>
        <div class="grid gap-x-6 gap-y-12 md:grid-cols-3"><BlogCard v-for="item in related" :key="item.id" :post="item" @click="selectRelatedArticle(item.slug)" /></div>
      </section>
    </article>
  </main>
</template>

<script setup lang="ts">
import { selectRelatedArticles } from '~~/utils/blog-related'
import { formatPrice } from '~~/utils/price'

const route = useRoute()
const { locale, t } = useI18n()
const runtime = useRuntimeConfig()
const slug = computed(() => String(route.params.slug))
const { data, error, status, refresh } = await useBlogPost(slug)
// A previous successful response must never survive a failed slug transition.
const post = computed(() => locale.value === 'en' && status.value === 'success' && !error.value && data.value?.slug === slug.value ? data.value : null)
// Keep the publisher's order while limiting the reading page to a small gear edit.
const articleProducts = computed(() => post.value?.products.slice(0, 3).map((product) => {
  const price = product.price
  if (price?.currencyCode !== 'USD') return { ...product, priceLabel: '' }

  const formatted = formatPrice(price.amount, price.currencyCode, { locale: 'en-US' })
  return { ...product, priceLabel: price.hasRange ? t('content.blog.priceFrom', { price: formatted }) : formatted }
}) ?? [])
const { selectArticleProduct, selectRelatedArticle } = useAnalyticsBlog({
  article: () => post.value,
  slug: () => String(route.params.slug ?? ''),
  ready: () => status.value === 'success',
})
const isNotFound = computed(() => error.value?.statusCode === 404 || (!error.value && status.value === 'success' && !post.value))
if (import.meta.server && locale.value === 'en' && !post.value) setResponseStatus(error.value?.statusCode || (isNotFound.value ? 404 : 502))
const { data: relatedPage, status: relatedStatus } = useBlogPosts(() => post.value ? { category: post.value.category } : {}, { clientOnly: true, enabled: () => Boolean(post.value), key: 'related-blog' })
const relatedLimit = 3
const sameCategoryRelated = computed(() => post.value && relatedStatus.value === 'success'
  ? selectRelatedArticles(slug.value, relatedPage.value?.posts, undefined, relatedLimit)
  : [])
const needsFallbackRelated = computed(() => Boolean(post.value) && relatedStatus.value === 'success' && sameCategoryRelated.value.length < relatedLimit)
const { data: fallbackRelatedPage, status: fallbackRelatedStatus } = useBlogPosts({}, { clientOnly: true, enabled: needsFallbackRelated, key: 'related-blog-fallback' })
const related = computed(() => needsFallbackRelated.value && fallbackRelatedStatus.value === 'success'
  ? selectRelatedArticles(slug.value, sameCategoryRelated.value, fallbackRelatedPage.value?.posts, relatedLimit)
  : sameCategoryRelated.value)
const formattedDate = computed(() => post.value ? new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(post.value.publishedAt)) : '')
const canonical = computed(() => new URL(`/blog/${slug.value}`, runtime.public.siteUrl).href)
const copied = ref(false)
const copyFailed = ref(false)
watch(slug, () => { copied.value = false; copyFailed.value = false })
async function copyLink() {
  try { await navigator.clipboard.writeText(canonical.value); copied.value = true; copyFailed.value = false }
  catch { copyFailed.value = true; copied.value = false }
}
useSeoMeta({ title: () => post.value?.seo.title ?? t('content.blog.title'), description: () => post.value?.seo.description ?? t('content.blog.englishNotice'), ogTitle: () => post.value?.title ?? t('content.blog.title'), ogDescription: () => post.value?.excerpt ?? t('content.blog.englishNotice'), ogImage: () => post.value?.coverImage, ogType: 'article', ogUrl: canonical, robots: () => locale.value === 'en' && post.value ? 'index, follow' : 'noindex, follow' })
useHead(() => ({ link: [{ rel: 'canonical', href: canonical.value }], script: locale.value === 'en' && post.value ? [{ type: 'application/ld+json', innerHTML: JSON.stringify({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'BlogPosting', headline: post.value.title, description: post.value.excerpt, image: post.value.coverImage, datePublished: post.value.publishedAt, author: { '@type': post.value.author === 'OZERO' ? 'Organization' : 'Person', name: post.value.author }, publisher: { '@type': 'Organization', name: 'OZERO' }, mainEntityOfPage: canonical.value },
  { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'OZERO Journal', item: new URL('/blog', runtime.public.siteUrl).href }, { '@type': 'ListItem', position: 2, name: post.value.title, item: canonical.value }] },
] }).replace(/</g, '\\u003c') }] : [] }))
</script>
