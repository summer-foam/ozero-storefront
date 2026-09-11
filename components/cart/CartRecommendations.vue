<template>
  <section v-if="products.length" class="mt-12">
    <div class="mb-5 flex items-center justify-between gap-4">
      <h2 class="text-lg font-semibold text-neutral-950">{{ $t('commerce.cart.recommended') }}</h2>
      <UButton :to="localePath('/')" variant="ghost" color="neutral" trailing-icon="i-lucide-arrow-right">
        {{ $t('copy.viewAll_kmabij') }}
      </UButton>
    </div>

    <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <div v-for="(product, index) in products" :key="product.id" class="space-y-3">
        <ProductCard :product="product" :analytics-list="{ id: 'cart_recommendations', name: 'Cart recommendations' }" :analytics-index="index" />
        <UButton
          block
          variant="outline"
          color="neutral"
          icon="i-lucide-plus"
          @click="emit('add', product)"
        >
          {{ $t('copy.add_17rv3f8') }}
        </UButton>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'
const localePath = useLocalePath()

defineProps<{ products: ProductCard[] }>()
const emit = defineEmits<{ add: [product: ProductCard] }>()
</script>
