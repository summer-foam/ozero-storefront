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
          <p class="mt-5 max-w-2xl text-base leading-8 text-neutral-600">
            {{ content.description }}
          </p>
          <p class="mt-6 text-sm font-medium text-neutral-500">
            Last updated: <span class="text-neutral-950">{{ content.updatedAt }}</span>
          </p>
        </div>
      </div>
    </section>

    <section class="container grid gap-10 py-12 lg:grid-cols-[280px_1fr] lg:py-16">
      <aside class="lg:sticky lg:top-24 lg:self-start">
        <nav aria-label="Policy contents" class="border-y border-neutral-200 py-5">
          <h2 class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Contents</h2>
          <ol class="mt-4 space-y-3">
            <li v-for="section in content.sections" :key="section.slug">
              <NuxtLink
                :to="`#${section.slug}`"
                class="block text-sm leading-6 text-neutral-600 transition hover:text-neutral-950"
              >
                {{ section.title }}
              </NuxtLink>
            </li>
          </ol>
        </nav>

        <div class="mt-6 border border-neutral-200 p-5">
          <UIcon name="i-lucide-message-circle-question" class="size-5 text-brand" />
          <h2 class="mt-4 text-sm font-semibold">Need help?</h2>
          <p class="mt-2 text-sm leading-6 text-neutral-600">
            Contact customer care with your order number and the details you want us to review.
          </p>
          <NuxtLink
            to="/contact"
            class="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:text-brand"
          >
            Contact OZERO
            <UIcon name="i-lucide-arrow-right" class="size-4" />
          </NuxtLink>
        </div>
      </aside>

      <article class="max-w-3xl divide-y divide-neutral-200">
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
            <div v-if="section.tableRows?.length" class="overflow-x-auto pt-2">
              <table class="min-w-full border border-neutral-200 text-left text-xs">
                <thead class="bg-neutral-100 text-neutral-950">
                  <tr>
                    <th scope="col" class="border-b border-neutral-200 px-3 py-2 font-semibold">Name</th>
                    <th scope="col" class="border-b border-neutral-200 px-3 py-2 font-semibold">Purpose</th>
                    <th scope="col" class="border-b border-neutral-200 px-3 py-2 font-semibold">Category</th>
                    <th scope="col" class="border-b border-neutral-200 px-3 py-2 font-semibold">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in section.tableRows" :key="row.name" class="border-t border-neutral-200 align-top">
                    <th scope="row" class="px-3 py-3 font-semibold text-neutral-950">{{ row.name }}</th>
                    <td class="px-3 py-3">{{ row.purpose }}</td>
                    <td class="px-3 py-3">{{ row.category }}</td>
                    <td class="px-3 py-3">{{ row.duration }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </article>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { PolicyPageContent } from '~~/data/support'

const props = defineProps<{
  content: PolicyPageContent
}>()

const breadcrumbItems = computed(() => [
  { label: 'Home', to: '/' },
  { label: 'Policies' },
  { label: props.content.title },
])
</script>
