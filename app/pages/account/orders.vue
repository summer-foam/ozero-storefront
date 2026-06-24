<template>
  <section class="container py-10">
    <h1 class="text-2xl font-semibold">My Orders</h1>

    <!-- TODO(Phase 2): replace with the real order-history list once the
         orders API + auth flow lands. -->
    <EmptyState
      icon="i-lucide-package"
      title="Order history is coming soon"
      description="Once you place an order, you'll be able to track it here."
      class="mt-10"
    >
      <template #action>
        <UButton color="neutral" to="/collections">Continue shopping</UButton>
      </template>
    </EmptyState>
  </section>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'My Orders',
  description: 'Track and review your OZERO orders.',
  robots: 'noindex, nofollow',
})
</script>
