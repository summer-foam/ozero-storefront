<template>
  <section class="container py-10">
    <h1 class="text-2xl font-semibold">Help &amp; Support</h1>

    <!-- TODO(Phase 2): replace with the real help center (FAQ, contact,
         self-service) once those flows land. -->
    <EmptyState
      icon="i-lucide-life-buoy"
      title="Help center is coming soon"
      description="Support articles and contact options will be available here shortly."
      class="mt-10"
    >
      <template #action>
        <UButton color="neutral" to="/contact">Contact us</UButton>
      </template>
    </EmptyState>
  </section>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'Help & Support',
  description: 'Get help with your OZERO orders, products and account.',
  robots: 'noindex, nofollow',
})
</script>
