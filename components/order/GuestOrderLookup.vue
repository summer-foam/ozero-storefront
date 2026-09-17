<template>
  <section class="container py-8 sm:py-10">
    <div class="mb-6 border-b border-neutral-200 pb-6">
      <p class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">{{ $t('commerce.order.guestTracking') }}</p>
      <h1 class="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">{{ $t('commerce.order.trackOrder') }}</h1>
      <p class="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">{{ $t('commerce.guestLookup.description') }}</p>
    </div>
    <div class="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr] lg:items-start">
      <form class="border border-neutral-200 bg-white p-5 sm:p-6" novalidate @submit.prevent="submit">
        <h2 class="text-xl font-semibold text-neutral-950">{{ $t('commerce.order.findOrder') }}</h2>
        <div class="mt-6 space-y-4">
          <div>
            <label for="track-order-number" class="block text-sm font-medium">
              {{ $t('commerce.order.orderNumber') }}
              <input
                id="track-order-number" v-model="form.orderNumber" type="text" autocomplete="off" placeholder="#1001" maxlength="64" required
                class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base outline-none focus:border-neutral-950"
                :aria-invalid="errors.orderNumber" :aria-describedby="errors.orderNumber ? 'track-number-error' : undefined" :disabled="pending">
            </label>
            <p v-if="errors.orderNumber" id="track-number-error" class="mt-2 text-sm text-red-600">{{ $t('commerce.guestLookup.invalidNumber') }}</p>
          </div>
          <div>
            <label for="track-order-email" class="block text-sm font-medium">
              {{ $t('commerce.guestLookup.email') }}
              <input
                id="track-order-email" v-model="form.email" type="email" autocomplete="email" placeholder="shopper@example.com" maxlength="254" required
                class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base outline-none focus:border-neutral-950"
                :aria-invalid="errors.email" :aria-describedby="errors.email ? 'track-email-error' : undefined" :disabled="pending">
            </label>
            <p v-if="errors.email" id="track-email-error" class="mt-2 text-sm text-red-600">{{ $t('commerce.guestLookup.invalidEmail') }}</p>
          </div>
        </div>
        <slot name="captcha" :set-token="setCaptchaToken" :reset-key="captchaReset" :pending="pending">
          <TurnstileChallenge
            v-if="captchaProvider === 'turnstile'"
            :site-key="turnstileManagedSiteKey"
            action="guest_order_lookup"
            mode="managed"
            :reset-key="captchaReset"
            @verified="setCaptchaToken"
            @expired="setCaptchaToken('')"
            @error="setCaptchaToken('')"
          />
        </slot>
        <UButton type="submit" color="neutral" size="lg" block class="mt-6" :loading="pending" :disabled="pending || (captchaRequired && !captchaToken)">{{ $t('commerce.order.trackOrder') }}</UButton>
        <p class="mt-4 text-xs leading-5 text-neutral-500">{{ $t('commerce.guestLookup.privacy') }}</p>
      </form>
      <div class="min-h-[360px]" aria-live="polite" :aria-busy="pending">
        <OrderDetailSkeleton v-if="pending" />
        <div v-else-if="errorCode" role="alert" class="border border-neutral-200 bg-white p-6">
          <h2 class="font-semibold">{{ $t('commerce.guestLookup.errorTitle') }}</h2>
          <p class="mt-2 text-sm leading-6 text-neutral-600">{{ $t(`commerce.guestLookup.errors.${errorCode}`) }}</p>
        </div>
        <GuestOrderDetail v-else-if="order" :order="order" />
        <div v-else class="border border-neutral-200 bg-white p-6">
          <h2 class="font-semibold">{{ $t('commerce.guestLookup.emptyTitle') }}</h2>
          <p class="mt-2 text-sm leading-6 text-neutral-600">{{ $t('commerce.guestLookup.emptyDescription') }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { GuestOrder, GuestOrderErrorCode, GuestOrderLookupInput } from '~~/types/guest-order'
import TurnstileChallenge from '~~/components/security/TurnstileChallenge.client.vue'
import GuestOrderDetail from './GuestOrderDetail.vue'
const props = defineProps<{ initialOrderNumber: string; order: GuestOrder | null; pending: boolean; errorCode: GuestOrderErrorCode }>()
const emit = defineEmits<{ lookup: [input: GuestOrderLookupInput]; clear: [] }>()
const form = reactive({ orderNumber: props.initialOrderNumber, email: '' })
const errors = reactive({ orderNumber: false, email: false })
const captchaToken = ref('')
const captchaReset = ref(0)
const publicConfig = useRuntimeConfig().public as Record<string, unknown> & {
  guestOrderCaptchaProvider?: string
  turnstileManagedSiteKey?: string
}
const captchaProvider = String(publicConfig.guestOrderCaptchaProvider ?? 'none').trim()
const captchaRequired = captchaProvider !== 'none'
const turnstileManagedSiteKey = String(publicConfig.turnstileManagedSiteKey ?? '')
function setCaptchaToken(token: string) { captchaToken.value = token }
function invalidate() {
  if (captchaToken.value) {
    captchaToken.value = ''
    captchaReset.value++
  }
  errors.orderNumber = false; errors.email = false
  emit('clear')
}
watch(() => props.initialOrderNumber, value => { form.orderNumber = value; form.email = ''; invalidate() })
watch(() => [form.orderNumber, form.email], invalidate, { flush: 'sync' })
function submit() {
  if (props.pending) return
  const orderNumber = form.orderNumber.trim()
  const email = form.email.trim()
  errors.orderNumber = !orderNumber.replace(/^#/, '') || orderNumber.length > 64
  errors.email = email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  if (errors.orderNumber || errors.email) return
  if (captchaRequired && !captchaToken.value) return
  emit('lookup', { orderNumber, email, ...(captchaToken.value ? { captchaToken: captchaToken.value } : {}) })
  // Every submission, including a retry, uses a fresh vendor token once enabled.
  captchaToken.value = ''; captchaReset.value++
}
</script>
