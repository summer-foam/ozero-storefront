<template>
  <section v-if="products.length" class="mt-12">
    <div class="mb-5 flex items-center justify-between gap-4">
      <h2 class="text-lg font-semibold text-neutral-950">{{ $t('commerce.cart.recommended') }}</h2>
      <UButton :to="localePath('/')" variant="ghost" color="neutral" trailing-icon="i-lucide-arrow-right">
        {{ $t('copy.viewAll_kmabij') }}
      </UButton>
    </div>

    <div class="-mx-2 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-2 scroll-smooth px-2 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-x-visible lg:px-0 lg:pb-0">
      <div v-for="(product, index) in products" :key="product.id" class="flex min-w-0 w-[72vw] flex-none snap-start flex-col gap-3 sm:w-72 lg:w-auto">
        <ProductCard :product="product" :analytics-list="{ id: 'cart_recommendations', name: 'Cart recommendations' }" :analytics-index="index" />
        <UButton
          class="mt-auto"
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
