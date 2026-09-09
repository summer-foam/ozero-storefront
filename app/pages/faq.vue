<template>
  <main class="bg-white text-neutral-950">
    <section class="border-b border-neutral-200 bg-neutral-100">
      <div class="container py-8 sm:py-10 lg:py-14">
        <Breadcrumb :items="breadcrumbItems" />

        <div class="mt-10 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
          <div class="max-w-3xl">
            <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{{ $t('copy.ozeroHelp_1uu88nr') }}</p>
            <h1 class="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              {{ $t('content.pages.faq') }}
            </h1>
            <p class="mt-5 max-w-2xl text-base leading-8 text-neutral-600">
              {{ $t('copy.findQuickAnswersAboutOrdersShippingReturnsProduct_1nxao5c') }}
            </p>
          </div>

          <div class="grid gap-3 sm:grid-cols-3">
            <NuxtLinkLocale
              v-for="action in quickActions"
              :key="action.label"
              :to="action.to"
              class="group border border-neutral-300 bg-white p-5 transition hover:border-neutral-950 active:scale-[0.98]"
            >
              <UIcon :name="action.icon" class="size-5 text-brand" />
              <span class="mt-4 block text-sm font-semibold">{{ action.label }}</span>
              <span class="mt-2 block text-sm leading-6 text-neutral-600">{{ action.description }}</span>
              <span class="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950">
                {{ $t('copy.open_n6hn1l') }}
                <UIcon name="i-lucide-arrow-right" class="size-4 transition group-hover:translate-x-0.5" />
              </span>
            </NuxtLinkLocale>
          </div>
        </div>
      </div>
    </section>

    <section class="container grid gap-10 py-12 lg:grid-cols-[280px_1fr] lg:py-16">
      <aside class="lg:sticky lg:top-24 lg:self-start">
        <nav v-if="faqSections.length" :aria-label="$t('copy.faqCategories_ti1kgh')" class="border-y border-neutral-200 py-5">
          <h2 class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('copy.categories_1upw6fh') }}</h2>
          <ol class="mt-4 space-y-3">
            <li v-for="category in faqSections" :key="category.slug">
              <a
                :href="`#${category.slug}`"
                class="block text-sm leading-6 text-neutral-600 transition hover:text-neutral-950"
              >
                {{ category.title }}
              </a>
            </li>
          </ol>
        </nav>

        <div class="mt-6 border border-neutral-200 p-5">
          <UIcon name="i-lucide-headphones" class="size-5 text-brand" />
          <h2 class="mt-4 text-sm font-semibold">{{ $t('copy.stillNeedHelp_wz6ecv') }}</h2>
          <p class="mt-2 text-sm leading-6 text-neutral-600">
            {{ $t('copy.sendUsYourOrderNumberProductNameAnd_mj4vi2') }}
          </p>
          <NuxtLinkLocale
            to="/contact"
            class="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:text-brand"
          >
            {{ $t('content.pages.contactCare') }}
            <UIcon name="i-lucide-arrow-right" class="size-4" />
          </NuxtLinkLocale>
        </div>
      </aside>

      <div class="space-y-12">
        <ContentStatus v-if="error || pending || !faqSections.length" :error="Boolean(error)" :pending="pending" @retry="refresh()" />
        <section
          v-for="category in faqSections"
          :id="category.slug"
          :key="category.slug"
          class="scroll-mt-28"
        >
          <div class="mb-5 border-b border-neutral-200 pb-5">
            <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ category.items.length }} {{ $t('copy.answers_i7u66c') }}</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-tight">{{ category.title }}</h2>
            <p class="mt-2 max-w-2xl text-sm leading-7 text-neutral-600">{{ category.description }}</p>
          </div>

          <ContentStatus v-if="!category.items.length" />
          <UAccordion v-else :items="category.accordionItems">
            <template #body="{ item }">
              <p class="whitespace-pre-line pb-5 text-sm leading-7 text-neutral-600">{{ item.answer }}</p>
            </template>
          </UAccordion>
        </section>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { FAQCategory } from '~~/types/support'
import { buildBreadcrumbSchema, buildFAQPageSchema } from '~~/utils/schema'

const { siteUrl } = useRuntimeConfig().public
const baseUrl = String(siteUrl).replace(/\/$/, '')
const localePath = useLocalePath()
const canonicalUrl = computed(() => `${baseUrl}${localePath('/faq')}`)
const { data, error, pending, refresh } = await useSupportContent('faq')
const faqCategories = computed<FAQCategory[]>(() => error.value ? [] : data.value?.categories ?? [])

const breadcrumbItems = [
  { label: 'Home', to: '/' },
  { label: 'FAQ' },
]

const quickActions = [
  {
    icon: 'i-lucide-package-search',
    label: 'Track an order',
    description: 'Review order status and shipment updates.',
    to: '/account/orders',
  },
  {
    icon: 'i-lucide-rotate-ccw',
    label: 'Returns',
    description: 'Check return window and refund timing.',
    to: '/policies/returns',
  },
  {
    icon: 'i-lucide-message-circle-question',
    label: 'Contact us',
    description: 'Send details to customer care.',
    to: '/contact',
  },
]

const faqSections = computed(() => faqCategories.value.map(category => ({
  ...category,
  accordionItems: category.items.map(item => ({
    label: item.question,
    value: item.id,
    answer: item.answer,
  })),
})))

const faqSchema = computed(() => buildFAQPageSchema(
  faqCategories.value.flatMap(category =>
    category.items.map(item => ({
      question: item.question,
      answer: item.answer,
    }))
  )
))
const breadcrumbSchema = computed(() => buildBreadcrumbSchema([
  { name: 'Home', url: `${baseUrl}${localePath('/')}` },
  { name: 'FAQ', url: canonicalUrl.value },
]))

useSeoMeta({
  title: 'FAQ',
  description: 'Find answers to common OZERO questions about orders, shipping, returns, refunds, glove sizing, care, payment, and account support.',
  ogTitle: 'OZERO FAQ',
  ogDescription: 'Answers to common OZERO customer care questions about orders, shipping, returns, products, and payment.',
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: [
    ...(faqCategories.value.some(category => category.items.length) ? [{ key: 'faq-content', type: 'application/ld+json', innerHTML: JSON.stringify(faqSchema.value).replace(/</g, '\\u003c') }] : []),
    { type: 'application/ld+json', innerHTML: JSON.stringify(breadcrumbSchema.value).replace(/</g, '\\u003c') },
  ],
}))
</script>
