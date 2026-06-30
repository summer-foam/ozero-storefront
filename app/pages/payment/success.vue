<template>
  <section class="container py-16">
    <div class="mx-auto max-w-2xl border border-neutral-200 bg-white p-8 text-center">
      <UIcon name="i-lucide-circle-check" class="mx-auto size-10 text-brand" />
      <h1 class="mt-5 text-3xl font-semibold text-neutral-950">Payment successful</h1>
      <p class="mt-3 text-neutral-600">
        {{ mock ? 'Mock checkout completed for gateway integration review.' : 'Your OZERO order has been received.' }}
      </p>
      <p v-if="orderNumber" class="mt-5 text-sm font-semibold uppercase tracking-[0.08em] text-neutral-950">
        Order {{ orderNumber }}
      </p>
      <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <UButton color="neutral" to="/collections">Continue shopping</UButton>
        <UButton variant="outline" color="neutral" to="/account/orders">View orders</UButton>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
const route = useRoute()
const orderNumber = computed(() => String(route.query.order ?? ''))
const mock = computed(() => route.query.mock === 'true')

useSeoMeta({
  title: 'Payment successful',
  robots: 'noindex,nofollow',
})
</script>
