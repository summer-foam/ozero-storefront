<template>
  <section class="container py-10">
    <h1 class="text-2xl font-semibold">Cart</h1>

    <EmptyState
      v-if="!cartStore.items.length"
      icon="i-lucide-shopping-cart"
      title="Your cart is empty"
      description="Browse our products and add something you love."
      class="mt-10"
    >
      <template #action>
        <UButton color="neutral" to="/collections">Continue shopping</UButton>
      </template>
    </EmptyState>

    <div v-else class="mt-6">
      <p class="text-sm text-neutral-500">
        {{ cartStore.items.length }} item(s) in your cart
      </p>
      <!-- TODO: full cart line-items + summary UI (Phase 1 cart page) -->
    </div>
  </section>
</template>

<script setup lang="ts">
const cartStore = useCartStore()

useSeoMeta({
  title: 'Cart',
  description: 'Review the items in your shopping cart before checkout.',
})
</script>
