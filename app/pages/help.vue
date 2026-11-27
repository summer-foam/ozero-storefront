<template>
  <main class="bg-white text-neutral-950">
    <section class="border-b border-neutral-200 bg-neutral-100">
      <div class="container py-8 sm:py-10 lg:py-14">
        <Breadcrumb :items="breadcrumbItems" />

        <div class="mt-10 max-w-3xl">
          <p class="border-l-2 border-brand pl-3 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-600">
            {{ $t('content.help.eyebrow') }}
          </p>
          <h1 class="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {{ $t('content.pages.helpSupport') }}
          </h1>
          <p class="mt-5 max-w-2xl text-base leading-8 text-neutral-600">
            {{ $t('content.help.subtitle') }}
          </p>
        </div>

        <nav :aria-label="$t('content.help.quickActionsAria')" class="mt-10">
          <h2 class="sr-only">{{ $t('content.help.quickActionsHeading') }}</h2>
          <HelpLinkGrid :items="quickActions" variant="hero" />
        </nav>
      </div>
    </section>

    <section class="container py-12 lg:py-16" aria-labelledby="help-faq-heading">
      <HelpFaqPreview
        heading-id="help-faq-heading"
        :categories="faqCategories"
        :pending="pending"
        :error="Boolean(error)"
        @retry="refresh()"
      />
    </section>

    <section class="border-t border-neutral-200 py-12 lg:py-16" aria-labelledby="help-policies-heading">
      <div class="container">
        <div class="mb-8 max-w-2xl">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">
            {{ $t('content.help.policiesSection.eyebrow') }}
          </p>
          <h2 id="help-policies-heading" class="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            {{ $t('content.help.policiesSection.title') }}
          </h2>
          <p class="mt-3 text-sm leading-7 text-neutral-600">
            {{ $t('content.help.policiesSection.description') }}
          </p>
        </div>

        <HelpLinkGrid :items="policyLinks" variant="policy" />
      </div>
    </section>

    <section class="border-t border-neutral-200 bg-neutral-50" aria-labelledby="help-cta-heading">
      <div class="container flex flex-col items-start justify-between gap-6 py-10 sm:flex-row sm:items-center lg:py-14">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">
            {{ $t('content.help.cta.eyebrow') }}
          </p>
          <h2 id="help-cta-heading" class="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
            {{ $t('content.help.cta.title') }}
          </h2>
          <p class="mt-3 max-w-xl text-sm leading-7 text-neutral-600">
            {{ $t('content.help.cta.description') }}
          </p>
        </div>
        <NuxtLinkLocale
          to="/contact"
          class="inline-flex min-h-12 shrink-0 items-center justify-center gap-4 bg-neutral-900 px-6 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
        >
          {{ $t('content.help.cta.button') }}
          <UIcon name="i-lucide-arrow-right" class="size-4" aria-hidden="true" />
        </NuxtLinkLocale>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { FAQCategory, HelpLinkItem } from '~~/types/support'
import { buildBreadcrumbSchema } from '~~/utils/schema'

const { t } = useI18n()
const localePath = useLocalePath()
const baseUrl = String(useRuntimeConfig().public.siteUrl).replace(/\/$/, '')
const canonicalUrl = computed(() => `${baseUrl}${localePath('/help')}`)

const { data, error, pending, refresh } = await useSupportContent('faq')
const faqCategories = computed<FAQCategory[]>(() => (error.value ? [] : data.value?.categories ?? []))

const breadcrumbItems = computed(() => [
  { label: t('common.nav.home'), to: '/' },
  { label: t('content.pages.helpSupport') },
])

const quickActions = computed<HelpLinkItem[]>(() => [
  {
    to: '/orders/track',
    icon: 'i-lucide-package-search',
    title: t('content.help.quickActions.trackOrder.title'),
    description: t('content.help.quickActions.trackOrder.description'),
    actionLabel: t('content.help.quickActions.trackOrder.cta'),
  },
  {
    to: '/account/orders',
    icon: 'i-lucide-receipt-text',
    title: t('content.help.quickActions.ordersReturns.title'),
    description: t('content.help.quickActions.ordersReturns.description'),
    actionLabel: t('content.help.quickActions.ordersReturns.cta'),
  },
  {
    to: '/size-guide',
    icon: 'i-lucide-ruler',
    title: t('content.help.quickActions.sizeGuide.title'),
    description: t('content.help.quickActions.sizeGuide.description'),
    actionLabel: t('content.help.quickActions.sizeGuide.cta'),
  },
  {
    to: '/contact',
    icon: 'i-lucide-headphones',
    title: t('content.help.quickActions.contactSupport.title'),
    description: t('content.help.quickActions.contactSupport.description'),
    actionLabel: t('content.help.quickActions.contactSupport.cta'),
  },
])

const policyLinks = computed<HelpLinkItem[]>(() => [
  {
    to: '/policies/shipping',
    icon: 'i-lucide-truck',
    title: t('content.policies.shipping'),
    description: t('content.help.policiesSection.items.shipping'),
    actionLabel: t('content.help.policiesSection.readPolicy'),
  },
  {
    to: '/policies/returns',
    icon: 'i-lucide-rotate-ccw',
    title: t('content.policies.returns'),
    description: t('content.help.policiesSection.items.returns'),
    actionLabel: t('content.help.policiesSection.readPolicy'),
  },
  {
    to: '/policies/privacy',
    icon: 'i-lucide-shield-check',
    title: t('content.policies.privacy'),
    description: t('content.help.policiesSection.items.privacy'),
    actionLabel: t('content.help.policiesSection.readPolicy'),
  },
  {
    to: '/policies/terms',
    icon: 'i-lucide-file-text',
    title: t('content.policies.terms'),
    description: t('content.help.policiesSection.items.terms'),
    actionLabel: t('content.help.policiesSection.readPolicy'),
  },
])

const breadcrumbSchema = computed(() => buildBreadcrumbSchema([
  { name: t('common.nav.home'), url: `${baseUrl}${localePath('/')}` },
  { name: t('content.pages.helpSupport'), url: canonicalUrl.value },
]))

useSeoMeta({
  title: () => t('content.help.seoTitle'),
  description: () => t('content.help.seoDescription'),
  ogTitle: () => `${t('content.help.seoTitle')} | OZERO`,
  ogDescription: () => t('content.help.seoDescription'),
  ogUrl: () => canonicalUrl.value,
  ogType: 'website',
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: [{
    key: 'help-breadcrumb',
    type: 'application/ld+json',
    innerHTML: JSON.stringify(breadcrumbSchema.value).replace(/</g, '\\u003c'),
  }],
}))
</script>
