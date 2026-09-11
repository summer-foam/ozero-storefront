<template>
  <section class="container py-10 md:py-16">
    <div class="mx-auto max-w-2xl border border-neutral-200 bg-white p-6 text-center sm:p-8">
      <UIcon name="i-lucide-shield-check" class="mx-auto size-10 text-brand" />
      <h1 class="mt-5 text-3xl font-semibold text-neutral-950 md:text-4xl">
        {{ $t('commerce.paymentRetired.title') }}
      </h1>
      <p class="mx-auto mt-3 max-w-xl text-sm leading-7 text-neutral-600">
        {{ $t('commerce.paymentRetired.description') }}
      </p>
      <div class="mt-8 grid gap-3 sm:grid-cols-3">
        <UButton color="neutral" :to="localePath('/account/orders')">
          {{ $t('commerce.paymentRetired.orders') }}
        </UButton>
        <UButton variant="outline" color="neutral" :to="localePath('/login')">
          {{ $t('commerce.paymentRetired.signIn') }}
        </UButton>
        <UButton variant="ghost" color="neutral" :to="localePath('/contact#contact-form')">
          {{ $t('commerce.paymentRetired.support') }}
        </UButton>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
const localePath = useLocalePath()
</script>
