<template>
  <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    <NuxtLinkLocale
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="group flex flex-col border bg-white p-6 transition hover:border-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 active:scale-[0.98]"
      :class="variant === 'hero' ? 'border-neutral-300' : 'border-neutral-200'"
    >
      <UIcon :name="item.icon" class="size-5 text-brand" aria-hidden="true" />
      <h3 class="mt-4 text-base font-semibold tracking-tight text-neutral-950">
        {{ item.title }}
      </h3>
      <p class="mt-2 text-sm leading-6 text-neutral-600">
        {{ item.description }}
      </p>
      <span class="mt-auto inline-flex items-center gap-2 pt-5 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition-colors group-hover:text-brand">
        {{ item.actionLabel }}
        <UIcon name="i-lucide-arrow-right" class="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </NuxtLinkLocale>
  </div>
</template>

<script setup lang="ts">
import type { HelpLinkItem } from '~~/types/support'

withDefaults(defineProps<{
  items: readonly HelpLinkItem[]
  variant?: 'hero' | 'policy'
}>(), {
  variant: 'policy',
})
</script>
