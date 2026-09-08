<template>
  <div v-if="items.length" data-trust-bar class="border-b border-neutral-200">
    <div class="container flex flex-wrap justify-center gap-x-8 gap-y-2 py-3 text-xs uppercase tracking-[0.1em] text-neutral-500">
      <template v-for="item in items" :key="item.id">
        <NuxtLinkLocale
          v-if="item.to"
          :to="item.to"
          class="inline-flex items-center gap-1.5 transition-colors hover:text-neutral-900"
        >
          <UIcon :name="item.icon" class="size-3.5" aria-hidden="true" />
          {{ item.text }}
        </NuxtLinkLocale>
        <span v-else class="inline-flex items-center gap-1.5">
          <UIcon :name="item.icon" class="size-3.5" aria-hidden="true" />
          {{ item.text }}
        </span>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { HomeTrustItem } from '~~/types/cms-section'

defineProps<{ items: HomeTrustItem[] }>()
</script>
