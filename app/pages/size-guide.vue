<script setup lang="ts">
import { buildBreadcrumbSchema } from '~~/utils/schema'

const { t } = useI18n()
const { groups, loading, error, load, refresh } = useSizeGuide()
await load()
const localePath = useLocalePath()
const { siteUrl } = useRuntimeConfig().public
const baseUrl = String(siteUrl).replace(/\/$/, '')
const canonicalUrl = computed(() => `${baseUrl}${localePath('/size-guide')}`)
const breadcrumbItems = computed(() => [
  { label: t('commerce.sizing.home'), to: localePath('/') },
  { label: t('commerce.sizing.faq'), to: localePath('/faq') },
  { label: t('commerce.sizing.breadcrumb') },
])

useSeoMeta({
  title: () => t('commerce.sizing.title'),
  description: () => t('commerce.sizing.seoDescription'),
  ogTitle: () => `${t('commerce.sizing.title')} | OZERO`,
  ogDescription: () => t('commerce.sizing.seoDescription'),
  ogUrl: () => canonicalUrl.value,
  ogType: 'website',
})
useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify(buildBreadcrumbSchema([
      { name: t('commerce.sizing.home'), url: `${baseUrl}${localePath('/')}` },
      { name: t('commerce.sizing.faq'), url: `${baseUrl}${localePath('/faq')}` },
      { name: t('commerce.sizing.breadcrumb'), url: canonicalUrl.value },
    ])),
  }],
}))
</script>

<template>
  <div class="bg-white text-neutral-950">
    <section class="border-b border-neutral-200 bg-neutral-100">
      <div class="container py-8 sm:py-10 lg:py-14">
        <Breadcrumb :items="breadcrumbItems" />
        <div class="mt-10 max-w-3xl">
          <p class="border-l-2 border-brand pl-3 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-600">{{ $t('commerce.sizing.eyebrow') }}</p>
          <h1 class="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{{ $t('commerce.sizing.title') }}</h1>
          <p class="mt-5 max-w-2xl text-base leading-8 text-neutral-600">{{ $t('commerce.sizing.intro') }}</p>
        </div>
      </div>
    </section>

    <section class="container py-10 sm:py-14 lg:py-16">
      <SizeGuide :groups="groups" :loading="loading" :error="error" @retry="refresh" />
    </section>

    <section class="border-t border-neutral-200 bg-neutral-50">
      <div class="container flex flex-col items-start justify-between gap-6 py-10 sm:flex-row sm:items-center lg:py-14">
        <div>
          <h2 class="text-xl font-semibold tracking-tight">{{ $t('commerce.sizing.needHelp') }}</h2>
          <p class="mt-3 max-w-xl text-sm leading-7 text-neutral-600">{{ $t('commerce.sizing.helpBody') }}</p>
        </div>
        <NuxtLinkLocale to="/contact" class="inline-flex min-h-12 shrink-0 items-center justify-center gap-6 bg-neutral-900 px-6 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-opacity hover:opacity-80">
          {{ $t('commerce.sizing.contact') }}
          <UIcon name="i-lucide-arrow-right" class="size-4" aria-hidden="true" />
        </NuxtLinkLocale>
      </div>
    </section>
  </div>
</template>
