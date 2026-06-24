<template>
  <section class="container py-10">
    <h1 class="text-2xl font-semibold">Account</h1>

    <!-- TODO(Phase 2): replace this placeholder with the real account dashboard
         once the auth/login flow lands (login, register, profile, addresses). -->
    <EmptyState
      icon="i-lucide-user"
      title="Your account is coming soon"
      description="Sign in, order tracking and saved items will be available here shortly."
      class="mt-10"
    >
      <template #action>
        <UButton color="neutral" to="/">Back to home</UButton>
      </template>
    </EmptyState>
  </section>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'Account',
  description: 'Manage your OZERO account, orders and saved items.',
  robots: 'noindex, nofollow',
})
</script>
