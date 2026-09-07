<template>
  <section class="container py-10 md:py-16">
    <div class="mx-auto max-w-4xl">
      <div class="border border-neutral-200 bg-white p-6 text-center sm:p-8">
        <UIcon :name="heroIcon" class="mx-auto size-10" :class="heroIconClass" />
        <p class="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">
          {{ parsed.mock || statusResult?.mock ? 'Mock payment review' : 'Secure payment result' }}
        </p>
        <h1 class="mt-3 text-3xl font-semibold text-neutral-950 md:text-4xl">{{ heroTitle }}</h1>
        <p class="mx-auto mt-3 max-w-2xl text-sm leading-7 text-neutral-600" aria-live="polite">
          {{ heroDescription }}
        </p>

        <div v-if="displayOrderNumber" class="mt-6 inline-flex border border-neutral-200 px-4 py-2 text-sm font-semibold uppercase tracking-[0.08em] text-neutral-950">
          {{ $t('commerce.order.order') }} {{ displayOrderNumber }}
        </div>

        <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <UButton color="neutral" :to="localePath('/')">{{ $t('common.actions.continueShopping') }}</UButton>
          <UButton variant="outline" color="neutral" :to="orderDetailTo">{{ $t('commerce.order.trackOrder') }}</UButton>
          <UButton variant="ghost" color="neutral" :to="localePath('/contact#contact-form')">{{ $t('copy.contactSupport_1ms7gdo') }}</UButton>
        </div>
      </div>

      <div class="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <section class="border border-neutral-200 bg-white p-6">
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('commerce.checkout.paymentStatus') }}</p>
              <h2 class="mt-2 text-xl font-semibold text-neutral-950">{{ statusLabel }}</h2>
            </div>
            <UIcon v-if="checkingStatus" name="i-lucide-loader-circle" class="size-5 animate-spin text-neutral-500" />
          </div>

          <p class="mt-4 text-sm leading-7 text-neutral-600">{{ statusDescription }}</p>
          <p v-if="statusResult?.status" class="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">
            {{ $t('copy.gatewayStatus_yg05p1') }} {{ statusResult.status }}
          </p>
        </section>

        <aside class="border border-neutral-200 bg-neutral-50 p-6">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('copy.nextSteps_1yayb3f') }}</p>
          <ul class="mt-4 space-y-3 text-sm leading-6 text-neutral-700">
            <li>{{ $t('copy.confirmationDetailsAreSentToYourEmailWhen_1weiv67') }}</li>
            <li>{{ $t('copy.useYourOrderNumberWhenContactingCustomerCare_968kzt') }}</li>
            <li>{{ $t('copy.orderTrackingAppearsInYourAccountAreaOnce_1byneuu') }}</li>
          </ul>
        </aside>
      </div>

      <section v-if="orderDetail" class="mt-8 border border-neutral-200 bg-white p-6">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('commerce.checkout.orderDetails') }}</p>
            <h2 class="mt-2 text-2xl font-semibold text-neutral-950">{{ $t('commerce.checkout.orderDetails') }}</h2>
          </div>
          <p class="text-sm text-neutral-600">{{ orderDetail.paymentType || parsed.provider.toUpperCase() }}</p>
        </div>

        <div v-if="orderDetail.items.length" class="mt-6 divide-y divide-neutral-200 border-y border-neutral-200">
          <article
            v-for="item in orderDetail.items"
            :key="item.id"
            class="grid grid-cols-[88px_minmax(0,1fr)] gap-4 py-5"
          >
            <NuxtImg
              v-if="item.image"
              :src="item.image"
              :alt="item.title"
              class="aspect-square w-full bg-neutral-100 object-cover"
              sizes="88px"
            />
            <div v-else class="aspect-square bg-neutral-100" />
            <div class="min-w-0">
              <h3 class="font-semibold text-neutral-950">{{ item.title }}</h3>
              <p v-if="item.variant" class="mt-1 text-sm text-neutral-600">{{ item.variant }}</p>
              <p class="mt-2 text-sm text-neutral-600">{{ $t('commerce.product.qty') }} {{ item.quantity }}</p>
              <p class="mt-3 text-sm font-semibold text-neutral-950">{{ formatPrice(item.lineTotal, item.currency) }}</p>
            </div>
          </article>
        </div>

        <div class="mt-6 grid gap-6 md:grid-cols-2">
          <dl class="space-y-3 text-sm">
            <div class="flex justify-between gap-4">
              <dt class="text-neutral-600">{{ $t('commerce.cart.subtotal') }}</dt>
              <dd class="font-medium text-neutral-950">{{ formatPrice(orderDetail.totals.subtotal, orderDetail.currency) }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-neutral-600">{{ $t('commerce.cart.discount') }}</dt>
              <dd class="font-medium text-neutral-950">{{ formatPrice(orderDetail.totals.discount, orderDetail.currency) }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-neutral-600">{{ $t('commerce.checkout.shipping') }}</dt>
              <dd class="font-medium text-neutral-950">{{ formatPrice(orderDetail.totals.shipping, orderDetail.currency) }}</dd>
            </div>
            <div class="flex justify-between gap-4 border-t border-neutral-200 pt-3 text-base">
              <dt class="font-semibold text-neutral-950">{{ $t('commerce.cart.total') }}</dt>
              <dd class="font-semibold text-neutral-950">{{ formatPrice(orderDetail.totals.total, orderDetail.currency) }}</dd>
            </div>
          </dl>

          <div>
            <p class="text-sm font-semibold text-neutral-950">{{ $t('copy.shippingSummary_li9yyf') }}</p>
            <p class="mt-2 text-sm leading-7 text-neutral-600">
              {{ shippingSummary }}
            </p>
            <p v-if="orderDetail.shippingMethod" class="mt-3 text-sm text-neutral-600">
              {{ orderDetail.shippingMethod }}
            </p>
          </div>
        </div>
      </section>

      <section v-else-if="orderLoading" class="mt-8 border border-neutral-200 bg-white p-6" role="status">
        <p class="text-sm text-neutral-600">{{ $t('copy.loadingOrderDetails_13z6nq1') }}</p>
      </section>

      <section v-else-if="orderError" class="mt-8 border border-amber-200 bg-amber-50 p-6">
        <h2 class="text-lg font-semibold text-neutral-950">{{ $t('copy.orderDetailsAreNotAvailableYet_16zd91v') }}</h2>
        <p class="mt-2 text-sm leading-7 text-neutral-700">
          {{ orderError }}
        </p>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { OrderDetail } from '~~/types/order'
import type { PaymentStatusResult } from '~~/types/payment'
const localePath = useLocalePath()

const MAX_STATUS_POLLS = 5
const STATUS_POLL_INTERVAL_MS = 2000

const route = useRoute()
const parsed = computed(() => parsePaymentResultQuery(route.query as Record<string, unknown>))
const statusResult = ref<PaymentStatusResult | null>(null)
const statusError = ref('')
const statusAttempts = ref(0)
const checkingStatus = ref(false)
const statusTimedOut = ref(false)
const orderDetail = ref<OrderDetail | null>(null)
const orderLoading = ref(false)
const orderError = ref('')
let statusTimer: ReturnType<typeof setTimeout> | null = null

const displayOrderNumber = computed(() =>
  orderDetail.value?.orderNumber || statusResult.value?.orderNumber || parsed.value.orderNumber,
)

const orderDetailTo = computed(() => displayOrderNumber.value ? `/orders/${displayOrderNumber.value}` : '/account/orders')

const statusKind = computed(() => statusResult.value ? classifyPaymentStatus(statusResult.value.status) : 'pending')

const heroTitle = computed(() => {
  if (statusKind.value === 'success') return 'Payment confirmed'
  if (statusKind.value === 'failed') return 'Payment confirmation needs attention'
  if (statusTimedOut.value || statusKind.value === 'unknown') return 'Payment confirmation is still pending'
  return 'Confirming payment'
})

const heroDescription = computed(() => {
  if (statusKind.value === 'success') return 'Your OZERO order has been received and the payment provider returned a successful confirmation.'
  if (statusKind.value === 'failed') return 'We received your return from the payment provider, but the payment status did not confirm successfully.'
  if (statusTimedOut.value) return 'The payment provider has not returned a final result yet. Keep your order number and check again shortly.'
  return 'We are checking the payment provider before showing the final result.'
})

const heroIcon = computed(() => {
  if (statusKind.value === 'success') return 'i-lucide-circle-check'
  if (statusKind.value === 'failed') return 'i-lucide-circle-alert'
  return 'i-lucide-loader-circle'
})

const heroIconClass = computed(() => {
  if (statusKind.value === 'success') return 'text-brand'
  if (statusKind.value === 'failed') return 'text-amber-600'
  return 'animate-spin text-neutral-500'
})

const statusLabel = computed(() => {
  if (statusKind.value === 'success') return 'Confirmed by payment provider'
  if (statusKind.value === 'failed') return 'Payment was not confirmed'
  if (statusTimedOut.value) return 'Still waiting for confirmation'
  if (statusError.value) return 'Retrying payment status'
  return 'Checking payment status'
})

const statusDescription = computed(() => {
  if (statusKind.value === 'success') return 'No further payment action is needed. We will use this status to continue the order workflow.'
  if (statusKind.value === 'failed') return 'Return to checkout if you want to retry the payment, or contact customer care with your order number.'
  if (statusTimedOut.value) return 'This can happen when a gateway takes longer to finalize. Avoid placing a duplicate order until you have checked the payment again.'
  if (statusError.value) return statusError.value
  return 'This page polls the local payment status route for a final result.'
})

const shippingSummary = computed(() => {
  if (!orderDetail.value) return ''
  const address = orderDetail.value.shippingAddress
  return [
    `${address.firstName} ${address.lastName}`.trim(),
    address.address1,
    address.address2,
    [address.city, address.state, address.zipCode].filter(Boolean).join(', '),
    address.country,
  ].filter(Boolean).join(', ')
})

async function loadOrderDetail() {
  if (!parsed.value.orderNumber) return
  orderLoading.value = true
  orderError.value = ''
  try {
    orderDetail.value = await getOrderDetail({
      orderNumber: parsed.value.orderNumber,
      email: parsed.value.email,
    })
  } catch {
    orderError.value = 'We could not load the order line items right now. The order number and payment actions remain available above.'
  } finally {
    orderLoading.value = false
  }
}

function clearStatusTimer() {
  if (!statusTimer) return
  clearTimeout(statusTimer)
  statusTimer = null
}

async function pollPaymentStatus() {
  if (!parsed.value.paymentId && !parsed.value.orderNumber) {
    statusTimedOut.value = true
    return
  }

  clearStatusTimer()
  checkingStatus.value = true
  statusAttempts.value += 1

  try {
    statusResult.value = await getPaymentStatus({
      provider: parsed.value.provider,
      ...(parsed.value.paymentId ? { paymentId: parsed.value.paymentId } : {}),
      ...(parsed.value.orderNumber ? { orderNumber: parsed.value.orderNumber } : {}),
    })
    statusError.value = ''
  } catch {
    statusError.value = 'We could not reach the payment status service. Retrying briefly before marking this as pending.'
  } finally {
    checkingStatus.value = false
  }

  const kind = statusResult.value ? classifyPaymentStatus(statusResult.value.status) : 'unknown'
  if (kind === 'success' || kind === 'failed') return

  if (statusAttempts.value >= MAX_STATUS_POLLS) {
    statusTimedOut.value = true
    return
  }

  statusTimer = setTimeout(() => {
    void pollPaymentStatus()
  }, STATUS_POLL_INTERVAL_MS)
}

onMounted(() => {
  void loadOrderDetail()
  void pollPaymentStatus()
})

onBeforeUnmount(() => {
  clearStatusTimer()
})

useSeoMeta({
  title: 'Payment result',
  robots: 'noindex,nofollow',
})
</script>
