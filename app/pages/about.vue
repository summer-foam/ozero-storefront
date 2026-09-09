<template>
  <main class="bg-white text-neutral-950">
    <ContentStatus v-if="error || pending" class="container" :error="Boolean(error)" :pending="pending" @retry="refresh()" />
    <section class="border-b border-neutral-200 bg-neutral-950 text-white">
      <div class="container grid gap-10 py-12 lg:min-h-[680px] lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:py-0">
        <div class="max-w-2xl py-8">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{{ $t('content.pages.about') }}</p>
          <h1 class="mt-5 text-4xl font-semibold leading-none tracking-tight sm:text-5xl lg:text-6xl">
            {{ content.hero?.title || $t('content.status.updating') }}
          </h1>
          <p class="mt-6 max-w-xl text-base leading-8 text-neutral-300">
            {{ content.hero?.body }}
          </p>
          <div class="mt-8 flex flex-wrap gap-3">
            <NuxtLinkLocale
              v-if="content.hero?.button"
              :to="content.hero.button.url"
              class="inline-flex items-center gap-2 bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:bg-neutral-200 active:scale-[0.98]"
            >
              {{ content.hero.button.label }}
              <UIcon name="i-lucide-arrow-right" class="size-4" />
            </NuxtLinkLocale>
            <NuxtLinkLocale
              v-if="content.hero?.secondaryButton"
              :to="content.hero.secondaryButton.url"
              class="inline-flex items-center gap-2 border border-white/30 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:border-white active:scale-[0.98]"
            >
              {{ content.hero.secondaryButton.label }}
              <UIcon name="i-lucide-book-open" class="size-4" />
            </NuxtLinkLocale>
          </div>
        </div>

        <div class="relative min-h-[360px] overflow-hidden lg:h-full">
          <NuxtImg
            v-if="content.hero?.image"
            :src="content.hero.image.url"
            :alt="content.hero.image.alt"
            class="absolute inset-0 h-full w-full object-cover"
            sizes="sm:100vw lg:58vw"
            preload
          />
          <ContentStatus v-else dark class="p-8" />
          <div class="absolute inset-0 bg-gradient-to-r from-neutral-950/30 via-transparent to-transparent" />
        </div>
      </div>
    </section>

    <section class="container grid gap-10 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:py-24">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ content.mission?.eyebrow }}</p>
        <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {{ content.mission?.title || $t('content.status.updating') }}
        </h2>
      </div>
      <div class="grid gap-6 text-sm leading-7 text-neutral-600 sm:grid-cols-2">
        <p>
          {{ content.mission?.body }}
        </p>
        <p>
          {{ content.mission?.secondaryBody }}
        </p>
      </div>
    </section>

    <section class="bg-neutral-100">
      <div class="container grid gap-10 py-16 lg:grid-cols-2 lg:items-center lg:py-24">
        <div class="relative min-h-[380px] overflow-hidden">
          <NuxtImg
            v-if="content.craft?.image"
            :src="content.craft.image.url"
            :alt="content.craft.image.alt"
            class="absolute inset-0 h-full w-full object-cover"
            sizes="sm:100vw lg:50vw"
          />
          <ContentStatus v-else class="p-8" />
        </div>
        <div class="max-w-xl lg:pl-8">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ content.craft?.eyebrow }}</p>
          <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            {{ content.craft?.title || $t('content.status.updating') }}
          </h2>
          <p class="mt-5 text-sm leading-7 text-neutral-600">
            {{ content.craft?.body }}
          </p>
          <ContentStatus v-if="content.craft && !content.craft.items.length" />
          <dl class="mt-8 grid gap-5 sm:grid-cols-3">
            <div v-for="metric in content.craft?.items ?? []" :key="metric.id" class="border-t border-neutral-300 pt-4">
              <dt class="text-2xl font-semibold tracking-tight">{{ metric.value }}</dt>
              <dd class="mt-1 text-xs uppercase tracking-[0.14em] text-neutral-500">{{ metric.title }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <section class="container py-16 lg:py-24">
      <div class="max-w-3xl">
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ content.values?.eyebrow }}</p>
        <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {{ content.values?.title || $t('content.status.updating') }}
        </h2>
      </div>

      <ContentStatus v-if="content.values && !content.values.items.length" />
      <div class="mt-10 grid gap-6 md:grid-cols-3">
        <article
          v-for="value in content.values?.items ?? []"
          :key="value.id"
          class="border border-neutral-200 bg-white p-6"
        >
          <UIcon :name="value.icon" class="size-6 text-brand" />
          <h3 class="mt-5 text-lg font-semibold">{{ value.title }}</h3>
          <p class="mt-3 text-sm leading-7 text-neutral-600">{{ value.body }}</p>
        </article>
      </div>
    </section>

    <section class="border-y border-neutral-200 bg-neutral-950 text-white">
      <div class="container grid gap-8 py-16 md:grid-cols-3 lg:py-20">
        <div class="md:col-span-1">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{{ content.process?.eyebrow }}</p>
          <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight">{{ content.process?.title || $t('content.status.updating') }}</h2>
        </div>
        <div class="grid gap-6 md:col-span-2 sm:grid-cols-3">
          <ContentStatus v-if="content.process && !content.process.items.length" dark />
          <div v-for="step in content.process?.items ?? []" :key="step.id" class="border-t border-white/20 pt-5">
            <p class="text-xs uppercase tracking-[0.16em] text-neutral-400">{{ step.kicker }}</p>
            <h3 class="mt-3 font-semibold">{{ step.title }}</h3>
            <p class="mt-3 text-sm leading-7 text-neutral-300">{{ step.body }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="container py-16 text-center lg:py-24">
      <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ content.cta?.eyebrow }}</p>
      <h2 class="mx-auto mt-4 max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
        {{ content.cta?.title || $t('content.status.updating') }}
      </h2>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <NuxtLinkLocale
          v-if="content.cta?.button"
              :to="content.cta.button.url"
          class="inline-flex items-center gap-2 bg-neutral-950 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-neutral-800 active:scale-[0.98]"
        >
          {{ content.cta.button.label }}
          <UIcon name="i-lucide-arrow-right" class="size-4" />
        </NuxtLinkLocale>
        <NuxtLinkLocale
          v-if="content.cta?.secondaryButton"
              :to="content.cta.secondaryButton.url"
          class="inline-flex items-center gap-2 border border-neutral-300 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:border-neutral-950 active:scale-[0.98]"
        >
          {{ content.cta.secondaryButton.label }}
          <UIcon name="i-lucide-book-open" class="size-4" />
        </NuxtLinkLocale>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { AboutContent } from '~~/types/support'
const { t } = useI18n()
const localePath = useLocalePath()
const baseUrl = String(useRuntimeConfig().public.siteUrl).replace(/\/$/, '')
const canonicalUrl = computed(() => `${baseUrl}${localePath('/about')}`)
const { data, error, pending, refresh } = await useSupportContent('about')
const content = computed<AboutContent>(() => (!error.value && data.value?.about) || { hero: null, mission: null, craft: null, values: null, process: null, cta: null })
useSeoMeta({
  title: () => t('content.pages.about'),
  description: () => content.value.hero?.body || t('content.status.updating'),
  ogTitle: () => content.value.hero?.title || t('content.pages.about'),
  ogDescription: () => content.value.hero?.body || t('content.status.updating'),
  ogImage: () => content.value.hero?.image?.url,
  ogUrl: () => canonicalUrl.value,
})
useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: [{ key: 'about-page', type: 'application/ld+json', innerHTML: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'AboutPage', name: t('content.pages.about'), url: canonicalUrl.value,
    description: content.value.hero?.body || t('content.status.updating'),
  }).replace(/</g, '\\u003c') }],
}))
</script>
