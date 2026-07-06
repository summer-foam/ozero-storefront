<template>
  <section class="container py-8 sm:py-10">
    <div class="mb-6 flex flex-col gap-4 border-b border-neutral-200 pb-6">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Order lookup</p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
          Track your order
        </h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
          Enter your order number and the email used at checkout to review shipment items, payment details and available next steps.
        </p>
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr] lg:items-start">
      <form class="border border-neutral-200 bg-white p-5 sm:p-6" novalidate @submit.prevent="submitLookup">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Guest tracking</p>
          <h2 class="mt-2 text-xl font-semibold text-neutral-950">Find your order</h2>
          <p class="mt-2 text-sm leading-6 text-neutral-600">
            Use the order number from your confirmation email. We ask for the checkout email to help protect guest order details.
          </p>
        </div>

        <div class="mt-6 space-y-4">
          <label for="track-order-number" class="block text-sm font-medium text-neutral-950">
            Order number
            <input
              id="track-order-number"
              v-model="form.orderNumber"
              type="text"
              autocomplete="off"
              placeholder="MOCK-PENDING"
              class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
              :aria-invalid="Boolean(errors.orderNumber)"
              :disabled="detail.pending.value"
            >
          </label>
          <p v-if="errors.orderNumber" class="mt-2 text-sm text-red-600">{{ errors.orderNumber }}</p>

          <label for="track-order-email" class="block text-sm font-medium text-neutral-950">
            Email address
            <input
              id="track-order-email"
              v-model="form.email"
              type="email"
              autocomplete="email"
              placeholder="shopper@example.com"
              class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
              :aria-invalid="Boolean(errors.email)"
              :disabled="detail.pending.value"
            >
          </label>
          <p v-if="errors.email" class="mt-2 text-sm text-red-600">{{ errors.email }}</p>
        </div>

        <UButton
          type="submit"
          color="neutral"
          size="lg"
          block
          class="mt-6"
          :loading="detail.pending.value"
          :disabled="detail.pending.value"
        >
          Track order
        </UButton>

        <p class="mt-4 text-xs leading-5 text-neutral-500">
          For privacy, the email you submit is not written back to the URL after a manual lookup.
        </p>
      </form>

      <div class="min-h-[360px]">
        <OrderDetailSkeleton v-if="detail.pending.value" />

        <ErrorState
          v-else-if="detail.error.value"
          code="Order unavailable"
          title="We could not load this order"
          :description="detail.error.value"
        >
          <template #actions>
            <UButton color="neutral" @click="retryLookup">Try again</UButton>
            <UButton to="/contact#contact-form" variant="outline" color="neutral">Contact support</UButton>
          </template>
        </ErrorState>

        <OrderDetailView
          v-else-if="detail.order.value"
          :order="detail.order.value"
          :action-loading="detail.actionLoading.value"
          :after-sales-to="detail.afterSalesTo.value"
          @continue-payment="detail.continuePayment"
          @confirm-receipt="confirmReceipt"
        />

        <EmptyState
          v-else
          icon="i-lucide-package-search"
          title="Enter your order details"
          description="Your order summary, items, totals and available next steps will appear here after lookup."
          class="border border-neutral-200 bg-white"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
const route = useRoute()
const router = useRouter()

useSeoMeta({
  title: 'Track Your Order',
  description: 'Track an OZERO guest order using the order number and checkout email address.',
  robots: 'noindex,nofollow',
})

const form = reactive({
  orderNumber: firstQueryValue(route.query.orderNumber) || firstQueryValue(route.query.order),
  email: firstQueryValue(route.query.email),
})
const errors = reactive({
  orderNumber: '',
  email: '',
})
const submittedOrderNumber = ref('')
const submittedEmail = ref('')

const detail = useOrderDetail({
  orderNumber: submittedOrderNumber,
  email: submittedEmail,
  context: 'standalone',
})

const initialOrderNumber = form.orderNumber.trim()
const initialEmail = form.email.trim()
if (initialOrderNumber && validateEmail(initialEmail)) {
  submittedOrderNumber.value = initialOrderNumber
  submittedEmail.value = initialEmail
  await detail.load()
}

function firstQueryValue(value: unknown) {
  if (Array.isArray(value)) return String(value[0] ?? '')
  return String(value ?? '')
}

function validateEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function validateForm() {
  errors.orderNumber = ''
  errors.email = ''

  const orderNumber = form.orderNumber.trim()
  const email = form.email.trim()

  if (!orderNumber) errors.orderNumber = 'Please enter your order number.'
  if (!email) errors.email = 'Please enter the email used at checkout.'
  else if (!validateEmail(email)) errors.email = 'Please enter a valid email address.'

  return !errors.orderNumber && !errors.email
}

async function submitLookup() {
  if (!validateForm()) return

  submittedOrderNumber.value = form.orderNumber.trim()
  submittedEmail.value = form.email.trim()

  // TODO: Verify Tarbo guest/no-token behavior for /order/GetOrderDetailDataSource before making the live endpoint the production source.
  await detail.load()

  if (detail.order.value && !detail.error.value) {
    await router.replace({
      path: '/orders/track',
      query: { orderNumber: submittedOrderNumber.value },
    })
  }
}

async function retryLookup() {
  if (!submittedOrderNumber.value || !submittedEmail.value) {
    await submitLookup()
    return
  }

  await detail.refresh()
}

function confirmReceipt() {
  if (!window.confirm('Confirm that you have received this order?')) return
  void detail.confirmReceipt()
}
</script>
