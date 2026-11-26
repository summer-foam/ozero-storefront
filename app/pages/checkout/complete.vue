<template>
  <section class="container py-12 md:py-20">
    <div class="mx-auto max-w-3xl space-y-6">
      <div class="border border-neutral-200 bg-white p-6 text-center sm:p-10">
        <UIcon name="i-lucide-package-check" class="size-12 text-brand" />
        <h1 class="mt-5 text-3xl font-semibold">
          {{ $t(hasAcknowledgement ? 'commerce.checkoutKit.thanks' : 'commerce.checkoutKit.noReceipt') }}
        </h1>

        <p v-if="displayOrderNumber" class="mt-4 text-lg font-medium">
          {{ displayOrderNumber }}
        </p>

        <div
          v-if="verifiedReceipt"
          class="mt-4 inline-flex items-center gap-2 border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 text-xs font-medium text-neutral-800"
          data-verified-receipt-badge="true"
        >
          <UIcon name="i-lucide-shield-check" class="size-4 text-emerald-700" aria-hidden="true" />
          <span>{{ $t('commerce.checkoutKit.verifiedBadge') }}</span>
          <span aria-hidden="true">·</span>
          <span>{{ paymentStatusLabel }}</span>
        </div>

        <p v-else-if="verificationStatus === 'verifying'" class="mt-4 text-sm text-neutral-600" role="status" aria-live="polite">
          {{ $t('commerce.checkoutKit.verifying') }}
        </p>

        <p v-else-if="verificationStatus === 'pending'" class="mt-4 text-sm text-neutral-600" role="status" aria-live="polite">
          {{ $t('commerce.checkoutKit.syncingPending') }}
        </p>

        <p v-if="shippingDestination" class="mt-3 text-xs text-neutral-500" data-verified-shipping-summary="true">
          {{ $t('commerce.checkoutKit.shippingTo', { destination: shippingDestination }) }}
        </p>

        <p class="mt-4 text-sm leading-7 text-neutral-600">
          {{ $t(verifiedReceipt ? 'commerce.checkoutKit.verifiedNote' : 'commerce.checkoutKit.paymentNote') }}
        </p>

        <div class="mt-8 flex flex-wrap justify-center gap-3">
          <UButton
            v-if="verifiedReceipt || verificationStatus === 'pending'"
            color="neutral"
            variant="outline"
            :loading="verificationStatus === 'verifying'"
            @click="refreshReceipt"
          >
            {{ $t('commerce.checkoutKit.refreshReceipt') }}
          </UButton>
          <UButton v-if="hasAcknowledgement" color="neutral" :to="localePath('/orders/track')">
            {{ $t('commerce.checkoutKit.viewOrder') }}
          </UButton>
          <UButton v-else color="neutral" variant="outline" :to="localePath('/orders/track')">
            {{ $t('commerce.checkoutKit.lookup') }}
          </UButton>
          <UButton color="neutral" variant="ghost" :to="localePath('/')">
            {{ $t('common.actions.continueShopping') }}
          </UButton>
        </div>

        <details v-if="debug && trace.length" class="mt-8 text-left text-xs text-neutral-600">
          <summary class="cursor-pointer">{{ $t('commerce.checkoutKit.diagnostics') }}</summary>
          <ol class="mt-2 list-inside list-decimal">
            <li v-for="(event, index) in trace" :key="index">{{ event }}</li>
          </ol>
        </details>
      </div>

      <GuestOrderDetail
        v-if="verifiedReceipt"
        :order="verifiedReceipt.order"
        data-verified-order-detail="true"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import { browserGuestOrderSession } from '~~/utils/guest-order-session'
import type { CheckoutKitReceipt } from '~~/types/checkout-kit'

const receipt = useState<CheckoutKitReceipt | null>('checkout-kit-receipt', () => null)
const trace = useState<string[]>('checkout-kit-trace', () => [])
const runtime = useRuntimeConfig().public
const debug = String(runtime.checkoutKitDebug) === 'true'
const useMock = Boolean(runtime.useMock)
const localePath = useLocalePath()
const { t, te } = useI18n()

const {
  verifiedReceipt,
  status: verificationStatus,
  verify: verifyReceipt,
  refresh: refreshReceipt,
} = useCheckoutReceipt(receipt)

const hasAcknowledgement = computed(() => Boolean(verifiedReceipt.value || receipt.value))
const displayOrderNumber = computed(() => verifiedReceipt.value?.order.number || receipt.value?.label || '')
const paymentStatusLabel = computed(() => {
  const code = verifiedReceipt.value?.order.paymentStatus ?? 'unknown'
  const key = `commerce.guestLookup.status.${code}`
  return te(key) ? t(key) : t('commerce.guestLookup.status.unknown')
})
const shippingDestination = computed(() => {
  const summary = verifiedReceipt.value?.shippingSummary
  if (!summary) return ''
  return [summary.city, summary.provinceCode, summary.countryCode].filter(Boolean).join(', ')
})

// Restore only this tab's receipt or verify via server-signed HttpOnly cookie;
// query parameters never prove completion.
onMounted(() => {
  if (!receipt.value) receipt.value = browserGuestOrderSession().read()?.receipt ?? null
  if (!useMock) void verifyReceipt()
})

useSeoMeta({ title: () => t('commerce.checkoutKit.thanks'), robots: 'noindex,nofollow' })
</script>
