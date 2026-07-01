<template>
  <section class="container py-10 md:py-16">
    <div class="mx-auto max-w-3xl border border-neutral-200 bg-white p-6 text-center sm:p-8">
      <UIcon name="i-lucide-circle-x" class="mx-auto size-10 text-red-600" />
      <p class="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Payment not completed</p>
      <h1 class="mt-3 text-3xl font-semibold text-neutral-950 md:text-4xl">{{ failureReason.title }}</h1>
      <p class="mx-auto mt-3 max-w-2xl text-sm leading-7 text-neutral-600">
        {{ failureReason.description }}
      </p>

      <p v-if="parsed.orderNumber" class="mt-6 inline-flex border border-neutral-200 px-4 py-2 text-sm font-semibold uppercase tracking-[0.08em] text-neutral-950">
        Order {{ parsed.orderNumber }}
      </p>

      <div class="mt-8 grid gap-3 sm:grid-cols-3">
        <UButton color="neutral" to="/checkout">Return to checkout</UButton>
        <UButton variant="outline" color="neutral" to="/cart">Review cart</UButton>
        <UButton variant="ghost" color="neutral" to="/contact#contact-form">Contact customer care</UButton>
      </div>

      <div class="mt-8 border border-neutral-200 bg-neutral-50 p-5 text-left">
        <h2 class="text-sm font-semibold text-neutral-950">What to do next</h2>
        <ul class="mt-3 space-y-2 text-sm leading-6 text-neutral-600">
          <li>Try a different payment method if your provider declined the transaction.</li>
          <li>Review your cart before retrying if the payment window was closed or cancelled.</li>
          <li>Contact customer care with your order number if you are unsure whether you were charged.</li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
const route = useRoute()
const parsed = computed(() => parsePaymentResultQuery(route.query as Record<string, unknown>))
const failureReason = computed(() => getPaymentFailureReasonFromQuery(route.query as Record<string, unknown>))

useSeoMeta({
  title: 'Payment failed',
  robots: 'noindex,nofollow',
})
</script>
