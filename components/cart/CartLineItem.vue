<template>
  <article class="grid gap-4 border-b border-neutral-200 py-5 sm:grid-cols-[112px_1fr_auto]">
    <NuxtImg
      v-if="item.image"
      :src="item.image"
      :alt="item.title"
      class="aspect-square w-full bg-neutral-100 object-cover sm:w-28"
    />
    <div v-else class="aspect-square w-full bg-neutral-100 sm:w-28" />

    <div class="min-w-0">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 class="text-sm font-semibold text-neutral-950">{{ item.title }}</h2>
          <p v-if="item.variant" class="mt-1 text-sm text-neutral-500">{{ item.variant }}</p>
        </div>
        <button
          type="button"
          :aria-label="`Remove ${item.title}`"
          class="shrink-0 text-neutral-400 transition-colors hover:text-neutral-950"
          @click="emit('remove', item.skuId)"
        >
          <UIcon name="i-lucide-x" class="size-5" />
        </button>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <QuantityStepper
          :model-value="item.quantity"
          :max="item.maxQuantity ?? 10"
          @update:model-value="emit('updateQuantity', item.skuId, $event)"
        />
        <p v-if="item.maxQuantity != null" class="text-xs text-neutral-500">
          {{ item.maxQuantity }} available
        </p>
      </div>
    </div>

    <div class="flex items-end justify-between gap-4 sm:block sm:text-right">
      <div>
        <p class="text-sm font-medium text-neutral-950">{{ format(item.price, item.currency) }}</p>
        <p
          v-if="item.originalPrice && item.originalPrice > item.price"
          class="mt-1 text-xs text-neutral-400 line-through"
        >
          {{ format(item.originalPrice, item.currency) }}
        </p>
      </div>
      <p class="text-sm font-semibold text-neutral-950 sm:mt-8">
        {{ format(item.price * item.quantity, item.currency) }}
      </p>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { CartItem } from '~~/types/cart'

const { format } = useCurrency()

defineProps<{ item: CartItem }>()
const emit = defineEmits<{
  updateQuantity: [skuId: string, quantity: number]
  remove: [skuId: string]
}>()
</script>
