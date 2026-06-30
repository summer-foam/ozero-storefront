<template>
  <NuxtLayout name="checkout">
    <section class="container py-8 md:py-12">
      <div class="text-center">
        <h1 class="text-3xl font-semibold text-neutral-950 md:text-4xl">Checkout</h1>
        <CheckoutStepper
          class="mt-7"
          :steps="checkout.steps"
          :current-step="checkout.currentStep.value"
          @select="checkout.setStep"
        />
      </div>

      <EmptyState
        v-if="!checkoutItems.length"
        icon="i-lucide-shopping-bag"
        title="Your cart is empty"
        description="Add items to your cart before starting checkout."
        class="mt-12"
      >
        <template #action>
          <UButton color="neutral" to="/collections">Continue shopping</UButton>
        </template>
      </EmptyState>

      <div v-else class="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div class="space-y-6">
          <div
            v-if="checkout.currentStep.value !== 'contact'"
            class="grid gap-3 border border-neutral-200 bg-white p-5 sm:grid-cols-[160px_minmax(0,1fr)_auto]"
          >
            <h2 class="font-semibold text-neutral-950">Contact</h2>
            <p class="text-neutral-700">{{ checkout.contact.email || 'Not set' }}</p>
            <button type="button" class="text-sm underline" @click="checkout.setStep('contact')">Edit</button>
          </div>

          <CheckoutContactForm
            v-if="checkout.currentStep.value === 'contact'"
            v-model:contact="checkout.contact"
            :errors="checkout.errors.value.contact"
          />

          <CheckoutShippingForm
            v-else-if="checkout.currentStep.value === 'shipping'"
            v-model:address="checkout.address"
            :errors="checkout.errors.value.address"
            :methods="checkout.shippingMethods.value"
            :selected-method-id="checkout.selectedShippingMethodId.value"
            @select-method="checkout.selectShippingMethod"
          />

          <CheckoutPaymentMethod
            v-else-if="checkout.currentStep.value === 'payment'"
            :provider="checkout.paymentProvider.value"
            :stripe-ready="checkout.sdkStatus.value.stripeReady"
            :paypal-ready="checkout.sdkStatus.value.paypalReady"
            :error="checkout.errors.value.payment.provider"
            @select="checkout.selectPaymentProvider"
          />

          <CheckoutReviewPanel
            v-else
            :contact="checkout.contact"
            :address="checkout.address"
            :provider="checkout.paymentProvider.value"
            @edit="checkout.setStep"
          />

          <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <UButton
              v-if="checkout.currentStep.value !== 'contact'"
              variant="ghost"
              color="neutral"
              icon="i-lucide-arrow-left"
              @click="checkout.goToPreviousStep"
            >
              Back
            </UButton>
            <span v-else />

            <UButton
              color="neutral"
              size="lg"
              class="min-w-64"
              :loading="checkout.submitting.value"
              @click="continueCheckout"
            >
              {{ checkout.currentStep.value === 'review' ? 'Place order' : 'Continue' }}
            </UButton>
          </div>

          <UAlert
            v-if="checkout.orderDraft.value"
            color="success"
            variant="soft"
            icon="i-lucide-circle-check"
            title="Mock order draft created"
            :description="`Order ${checkout.orderDraft.value.orderNumber} is ready for payment integration.`"
          />
        </div>

        <CheckoutSummary
          class="lg:sticky lg:top-8"
          :items="checkoutItems"
          :summary="checkout.summary.value"
          :express-loading="checkout.expressLoading.value"
          :checkout-loading="checkout.submitting.value"
          :tax-label="taxLabel"
          :sdk-note="sdkNote"
          @checkout="checkout.setStep('contact')"
          @express="checkout.startExpressCheckout"
        />
      </div>
    </section>
  </NuxtLayout>
</template>

<script setup lang="ts">
const checkout = useCheckout()
const cartStore = useCartStore()

const checkoutItems = computed(() => cartStore.items)

const taxLabel = computed(() =>
  checkout.currentStep.value === 'review' ? 'USD 0.00' : 'Calculated at review',
)

const sdkNote = computed(() => {
  const missing: string[] = []
  if (!checkout.sdkStatus.value.stripeReady) missing.push('Stripe publishable key')
  if (!checkout.sdkStatus.value.paypalReady) missing.push('PayPal client ID')
  return missing.length
    ? `${missing.join(' and ')} not configured; mock sessions remain available.`
    : ''
})

async function continueCheckout() {
  if (checkout.currentStep.value !== 'review') {
    await checkout.goToNextStep()
    return
  }

  const order = await checkout.placeOrder()
  if (order) {
    await navigateTo(`/payment/success?order=${encodeURIComponent(order.orderNumber)}&mock=true`)
  }
}

onMounted(async () => {
  cartStore.hydrate()
  await checkout.loadShippingMethods()
})

useSeoMeta({
  title: 'Checkout',
  description: 'Complete your OZERO order securely.',
  robots: 'noindex,nofollow',
})

definePageMeta({
  layout: false,
})
</script>
