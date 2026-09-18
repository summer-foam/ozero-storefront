<template>
  <main class="bg-white text-neutral-950">
    <section class="border-b border-neutral-200 bg-neutral-100">
      <div class="container py-8 sm:py-10 lg:py-14">
        <Breadcrumb :items="breadcrumbItems" />

        <div class="mt-10 max-w-3xl">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{{ content.eyebrow }}</p>
          <h1 class="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {{ content.title }}
          </h1>
          <p v-if="content.description" class="mt-5 max-w-2xl text-base leading-8 text-neutral-600">
            {{ content.description }}
          </p>
          <p v-if="content.updatedAt" class="mt-6 text-sm font-medium text-neutral-500">
            {{ $t('copy.lastUpdated_mgay80') }} <span class="text-neutral-950">{{ content.updatedAt }}</span>
          </p>
        </div>
      </div>
    </section>

    <section class="container grid gap-10 py-12 lg:grid-cols-[280px_1fr] lg:py-16">
      <aside class="lg:sticky lg:top-24 lg:self-start">
        <nav v-if="contents.length" :aria-label="$t('copy.policyContents_1nuc66z')" class="border-y border-neutral-200 py-5">
          <h2 class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('content.pages.contents') }}</h2>
          <ol class="mt-4 space-y-3">
            <li v-for="section in contents" :key="section.slug">
              <a
                :href="`#${section.slug}`"
                class="block text-sm leading-6 text-neutral-600 transition hover:text-neutral-950"
              >
                {{ section.title }}
              </a>
            </li>
          </ol>
        </nav>

        <div class="mt-6 border border-neutral-200 p-5">
          <UIcon name="i-lucide-message-circle-question" class="size-5 text-brand" />
          <h2 class="mt-4 text-sm font-semibold">{{ $t('content.pages.needHelp') }}</h2>
          <p class="mt-2 text-sm leading-6 text-neutral-600">
            {{ $t('copy.contactCustomerCareWithYourOrderNumberAnd_17f3ss2') }}
          </p>
          <NuxtLinkLocale
            to="/contact"
            class="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:text-brand"
          >
            {{ $t('content.pages.contact') }}
            <UIcon name="i-lucide-arrow-right" class="size-4" />
          </NuxtLinkLocale>
        </div>
      </aside>

      <article class="min-w-0 max-w-3xl divide-y divide-neutral-200">
        <ContentStatus v-if="error || pending || (!content.bodyHtml && !content.sections.length)" :error="error" :pending="pending" @retry="$emit('retry')" />
        <!-- HTML is sanitized by the server-side Shopify support adapter. -->
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div v-else-if="content.bodyHtml" class="policy-prose" v-html="content.bodyHtml" />
        <template v-else>
        <section
          v-for="section in content.sections"
          :id="section.slug"
          :key="section.slug"
          class="scroll-mt-28 py-8 first:pt-0"
        >
          <h2 class="text-2xl font-semibold tracking-tight">{{ section.title }}</h2>
          <div class="mt-5 space-y-4 text-sm leading-7 text-neutral-600">
            <p v-for="paragraph in section.paragraphs" :key="paragraph">
              {{ paragraph }}
            </p>
            <ul v-if="section.bullets?.length" class="space-y-2 pt-1">
              <li v-for="item in section.bullets" :key="item" class="flex gap-3">
                <span class="mt-3 size-1.5 shrink-0 bg-brand" />
                <span>{{ item }}</span>
              </li>
            </ul>
          </div>
        </section>
        </template>
        <slot name="supplement" />
      </article>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { PolicyPageContent } from '~~/types/support'

const props = defineProps<{
  content: PolicyPageContent
  error?: boolean
  pending?: boolean
}>()
defineEmits<{ retry: [] }>()
const contents = computed(() => props.error || props.pending ? [] : props.content.contents ?? props.content.sections)

const breadcrumbItems = computed(() => [
  { label: 'Home', to: '/' },
  { label: 'Policies' },
  { label: props.content.title },
])
</script>

<style scoped>
.policy-prose { color: var(--color-neutral-600); font-size: 0.875rem; line-height: 1.75rem; overflow-wrap: anywhere; overflow-x: auto; }
.policy-prose :deep(h2) { color: var(--color-neutral-950); font-size: 1.5rem; font-weight: 600; letter-spacing: -0.025em; line-height: 2rem; margin-top: 2rem; padding-top: 2rem; border-top: 1px solid var(--color-neutral-200); scroll-margin-top: 7rem; }
.policy-prose :deep(h2:first-child) { margin-top: 0; padding-top: 0; border-top: 0; }
.policy-prose :deep(h3), .policy-prose :deep(h4), .policy-prose :deep(h5), .policy-prose :deep(h6) { color: var(--color-neutral-950); font-weight: 600; font-size: 1.125rem; margin-top: 1.5rem; scroll-margin-top: 7rem; }
.policy-prose :deep(p), .policy-prose :deep(ul), .policy-prose :deep(ol), .policy-prose :deep(table), .policy-prose :deep(blockquote) { margin-top: 1.25rem; }
.policy-prose :deep(ul) { list-style: disc; padding-left: 1.5rem; }
.policy-prose :deep(ul li::marker) { color: var(--color-brand); }
.policy-prose :deep(ol) { list-style: decimal; padding-left: 1.5rem; }
.policy-prose :deep(li + li) { margin-top: 0.5rem; }
.policy-prose :deep(a) { color: var(--color-neutral-950); text-decoration: underline; text-underline-offset: 3px; }
.policy-prose :deep(table) { width: 100%; border-collapse: collapse; }
.policy-prose :deep(th), .policy-prose :deep(td) { border: 1px solid var(--color-neutral-200); padding: 0.75rem; text-align: start; }
.policy-prose :deep(blockquote) { border-left: 3px solid var(--color-neutral-200); padding-left: 1rem; }
</style>
