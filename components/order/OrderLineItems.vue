<template>
  <div :class="['divide-y divide-neutral-200 border-y border-neutral-200', $attrs.class]">
    <article
      v-for="item in items"
      :key="item.id"
      class="grid grid-cols-[88px_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[104px_minmax(0,1fr)_8rem] sm:items-center"
    >
      <NuxtImg
        v-if="item.image"
        :src="item.image"
        :alt="item.title"
        class="aspect-square w-full bg-neutral-100 object-cover"
        sizes="104px"
      />
      <div v-else class="aspect-square bg-neutral-100" />

      <div class="min-w-0">
        <h4 class="font-semibold text-neutral-950">{{ item.title || 'OZERO item' }}</h4>
        <p v-if="item.variant" class="mt-1 text-sm text-neutral-600">{{ item.variant }}</p>
        <p class="mt-2 text-sm text-neutral-600">{{ $t('commerce.product.qty') }} {{ item.quantity }}</p>
        <p class="mt-3 text-sm font-semibold text-neutral-950 sm:hidden">
          {{ formatPrice(item.lineTotal, item.currency) }}
        </p>
      </div>

      <p class="hidden text-right text-sm font-semibold text-neutral-950 sm:block">
        {{ formatPrice(item.lineTotal, item.currency) }}
      </p>
    </article>

    <EmptyState
      v-if="!items.length"
      icon="i-lucide-package-open"
      :title="$t('copy.noItemsAvailable_vhpjxh')"
      description="This order does not include item details yet."
      class="border-0 py-8"
    />
  </div>
</template>

<script setup lang="ts">
import type { OrderLineItem } from '~~/types/order'

defineProps<{
  items: OrderLineItem[]
}>()
</script>
