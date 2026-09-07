<template>
  <nav :aria-label="$t('copy.breadcrumb_dfc3fw')" class="text-xs text-neutral-500">
    <ol class="flex flex-wrap items-center gap-1.5">
      <li v-for="(item, index) in items" :key="index" class="flex items-center gap-1.5">
        <NuxtLinkLocale v-if="item.to" :to="item.to" class="transition-colors hover:text-neutral-900">{{ item.label }}</NuxtLinkLocale>
        <span v-else class="text-neutral-900">{{ item.label }}</span>
        <span v-if="index < items.length - 1" aria-hidden="true" class="text-neutral-300">/</span>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
defineProps<{ items: { label: string; to?: string }[] }>()
</script>
