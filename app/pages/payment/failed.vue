<template>
  <section class="container py-16">
    <div class="mx-auto max-w-2xl border border-neutral-200 bg-white p-8 text-center">
      <UIcon name="i-lucide-circle-x" class="mx-auto size-10 text-red-600" />
      <h1 class="mt-5 text-3xl font-semibold text-neutral-950">Payment failed</h1>
      <p class="mt-3 text-neutral-600">
        We could not confirm your payment. You can return to checkout and try another method.
      </p>
      <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <UButton color="neutral" to="/checkout">Return to checkout</UButton>
        <UButton variant="outline" color="neutral" to="/cart">Review cart</UButton>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'Payment failed',
  robots: 'noindex,nofollow',
})
</script>
