<template>
  <section class="container py-12 md:py-20">
    <div class="mx-auto max-w-2xl border border-neutral-200 bg-white p-6 text-center sm:p-10">
      <UIcon name="i-lucide-package-check" class="size-12 text-brand" />
      <h1 class="mt-5 text-3xl font-semibold">{{ $t(receipt ? 'commerce.checkoutKit.thanks' : 'commerce.checkoutKit.noReceipt') }}</h1>
      <p v-if="receipt?.label" class="mt-4 text-lg font-medium">{{ receipt.label }}</p>
      <p class="mt-4 text-sm leading-7 text-neutral-600">{{ $t('commerce.checkoutKit.paymentNote') }}</p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <UButton v-if="receipt" color="neutral" :to="localePath('/orders/track')">{{ $t('commerce.checkoutKit.viewOrder') }}</UButton>
        <UButton v-else color="neutral" variant="outline" :to="localePath('/orders/track')">{{ $t('commerce.checkoutKit.lookup') }}</UButton>
        <UButton color="neutral" variant="ghost" :to="localePath('/')">{{ $t('common.actions.continueShopping') }}</UButton>
      </div>
      <details v-if="debug && trace.length" class="mt-8 text-left text-xs text-neutral-600">
        <summary class="cursor-pointer">{{ $t('commerce.checkoutKit.diagnostics') }}</summary>
        <ol class="mt-2 list-inside list-decimal"><li v-for="(event, index) in trace" :key="index">{{ event }}</li></ol>
      </details>
    </div>
  </section>
</template>

<script setup lang="ts">
import { browserGuestOrderSession } from '~~/utils/guest-order-session'
import type { CheckoutKitReceipt } from '~~/types/checkout-kit'
const receipt = useState<CheckoutKitReceipt | null>('checkout-kit-receipt', () => null)
const trace = useState<string[]>('checkout-kit-trace', () => [])
const debug = String(useRuntimeConfig().public.checkoutKitDebug) === 'true'
const localePath = useLocalePath()
const { t } = useI18n()
// Restore only this tab's receipt; query parameters never prove completion.
onMounted(() => { if (!receipt.value) receipt.value = browserGuestOrderSession().read()?.receipt ?? null })
useSeoMeta({ title: () => t('commerce.checkoutKit.thanks'), robots: 'noindex,nofollow' })
</script>
