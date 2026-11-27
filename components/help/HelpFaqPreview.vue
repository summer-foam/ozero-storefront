<template>
  <div>
    <div class="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="max-w-2xl">
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">
          {{ $t('content.help.faqSection.eyebrow') }}
        </p>
        <h2 :id="headingId" class="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          {{ $t('content.help.faqSection.title') }}
        </h2>
        <p class="mt-3 text-sm leading-7 text-neutral-600">
          {{ $t('content.help.faqSection.description') }}
        </p>
      </div>

      <NuxtLinkLocale
        to="/faq"
        class="group inline-flex shrink-0 items-center gap-2 self-start border border-neutral-300 bg-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:border-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:self-auto"
      >
        {{ $t('content.help.faqSection.viewAll') }}
        <UIcon name="i-lucide-arrow-right" class="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </NuxtLinkLocale>
    </div>

    <ContentStatus
      v-if="error || pending || !categories.length"
      :error="Boolean(error)"
      :pending="pending"
      @retry="$emit('retry')"
    />

    <div v-else class="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      <article
        v-for="category in categories"
        :key="category.slug"
        class="flex flex-col border border-neutral-200 bg-white p-6"
      >
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">
          {{ $t('content.help.faqSection.articleCount', { count: category.items.length }) }}
        </p>
        <h3 class="mt-3 text-lg font-semibold tracking-tight text-neutral-950">
          {{ category.title }}
        </h3>
        <p v-if="category.description" class="mt-2 text-sm leading-6 text-neutral-600">
          {{ category.description }}
        </p>

        <ul
          v-if="category.items.length"
          class="mt-5 space-y-2.5 border-t border-neutral-200 pt-4 text-sm leading-6 text-neutral-700"
        >
          <li
            v-for="item in category.items.slice(0, 3)"
            :key="item.id"
            class="flex gap-2.5"
          >
            <span class="mt-2.5 size-1.5 shrink-0 bg-brand" aria-hidden="true" />
            <span>{{ item.question }}</span>
          </li>
        </ul>
        <p v-else class="mt-5 border-t border-neutral-200 pt-4 text-sm leading-6 text-neutral-500">
          {{ $t('content.help.faqSection.emptyCategory') }}
        </p>

        <NuxtLinkLocale
          :to="`/faq#${category.slug}`"
          class="group mt-auto inline-flex items-center gap-2 pt-5 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950"
        >
          {{ $t('content.help.faqSection.browseTopic') }}
          <UIcon name="i-lucide-arrow-right" class="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </NuxtLinkLocale>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { FAQCategory } from '~~/types/support'

withDefaults(defineProps<{
  categories: readonly FAQCategory[]
  pending?: boolean
  error?: boolean
  headingId?: string
}>(), {
  pending: false,
  error: false,
  headingId: 'help-faq-heading',
})

defineEmits<{ retry: [] }>()
</script>
