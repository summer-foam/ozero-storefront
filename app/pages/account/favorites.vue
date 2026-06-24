<template>
  <section class="container py-10">
    <h1 class="text-2xl font-semibold">Saved Items</h1>

    <!-- TODO(Phase 2): replace with the real favorites list once the
         member favorites API + auth flow lands. -->
    <EmptyState
      icon="i-lucide-heart"
      title="Saved items are coming soon"
      description="Items you save will appear here so you can find them later."
      class="mt-10"
    >
      <template #action>
        <UButton color="neutral" to="/collections">Browse products</UButton>
      </template>
    </EmptyState>
  </section>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'Saved Items',
  description: 'Your saved OZERO products, all in one place.',
  robots: 'noindex, nofollow',
})
</script>
