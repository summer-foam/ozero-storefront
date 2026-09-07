<template>
  <div class="grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
    <article v-for="category in categories" :key="category.id || category.slug" class="border-t border-neutral-300 pt-4">
      <NuxtLinkLocale :to="`/collections/${category.slug}`" class="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-4">
        <div class="relative aspect-[4/3] overflow-hidden bg-neutral-100">
          <NuxtImg
            v-if="category.image"
            :src="category.image"
            :alt="category.title"
            class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
          />
          <div v-else class="flex h-full items-center justify-center bg-neutral-100 text-neutral-300">
            <UIcon name="i-lucide-layout-grid" class="size-10" />
          </div>
        </div>
        <div class="mt-4 flex items-start justify-between gap-3">
          <div>
            <h2 class="text-base font-semibold text-neutral-900">{{ category.title }}</h2>
            <p v-if="category.productCount != null" class="mt-1 text-xs uppercase tracking-[0.1em] text-neutral-500">
              {{ category.productCount }} {{ $t('copy.products_m4k32l') }}
            </p>
          </div>
          <UIcon name="i-lucide-arrow-up-right" class="mt-0.5 size-4 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
        </div>
      </NuxtLinkLocale>

      <ul v-if="category.children?.length" class="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
        <li v-for="child in category.children" :key="child.id || child.slug">
          <NuxtLinkLocale
            :to="`/collections/${child.slug}`"
            class="flex items-center justify-between gap-3 py-3 text-sm text-neutral-700 transition-colors hover:text-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 motion-reduce:transition-none"
          >
            <span>{{ child.title }}</span>
            <span v-if="child.productCount != null" class="text-xs text-neutral-400">{{ child.productCount }}</span>
          </NuxtLinkLocale>
        </li>
      </ul>
    </article>
  </div>
</template>

<script setup lang="ts">
import type { Category } from '~~/types/category'

defineProps<{ categories: Category[] }>()
</script>
