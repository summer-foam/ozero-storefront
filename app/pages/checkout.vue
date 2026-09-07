<template>
  <NuxtLayout name="checkout">
    <section v-if="!checkoutEnabled" class="container py-16 md:py-24">
      <EmptyState
        icon="i-lucide-map-pin-off"
        :title="$t('commerce.checkout.marketUnavailableTitle')"
        :description="$t('commerce.checkout.marketUnavailableDescription')"
      >
        <template #action>
          <UButton color="neutral" :to="localePath('/cart')">
            {{ $t('commerce.checkout.backToCart') }}
          </UButton>
        </template>
      </EmptyState>
    </section>

    <section v-else-if="checkout" class="container py-8 md:py-12">
      <div class="text-center">
        <h1 class="text-3xl font-semibold text-neutral-950 md:text-4xl">{{ $t('commerce.checkout.checkout') }}</h1>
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
        :title="$t('commerce.cart.empty')"
        description="Add items to your cart before starting checkout."
        class="mt-12"
      >
        <template #action>
          <UButton color="neutral" :to="localePath('/')">{{ $t('common.actions.continueShopping') }}</UButton>
        </template>
      </EmptyState>

      <div v-else class="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div class="space-y-6">
          <div
            v-if="checkout.currentStep.value !== 'contact'"
            class="grid gap-3 border border-neutral-200 bg-white p-5 sm:grid-cols-[160px_minmax(0,1fr)_auto]"
          >
            <h2 class="font-semibold text-neutral-950">{{ $t('commerce.checkout.contact') }}</h2>
            <p class="text-neutral-700">{{ checkout.contact.email || 'Not set' }}</p>
            <button type="button" class="text-sm underline" @click="checkout.setStep('contact')">{{ $t('commerce.checkout.edit') }}</button>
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
            :show-mock-notice="!checkout.isShopifyBridge"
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
              {{ $t('common.actions.back') }}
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
            v-if="checkout.orderDraft.value && !checkout.isShopifyBridge"
            color="success"
            variant="soft"
            icon="i-lucide-circle-check"
            :title="$t('copy.mockOrderDraftCreated_1c9c9w0')"
            :description="`Order ${checkout.orderDraft.value.orderNumber} is ready for payment integration.`"
          />
          <UAlert
            v-if="checkout.checkoutError.value"
            color="error"
            variant="soft"
            icon="i-lucide-circle-alert"
            title="Checkout could not be prepared"
            :description="checkout.checkoutError.value"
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
          :show-express-actions="!checkout.isShopifyBridge"
          @checkout="checkout.setStep('contact')"
          @express="checkout.startExpressCheckout"
        />
      </div>
    </section>
  </NuxtLayout>
</template>

<script setup lang="ts">
const storefront = useStorefrontMarket()
const checkoutEnabled = storefront.checkoutEnabled
const checkout = checkoutEnabled.value ? useCheckout() : null
const cartStore = checkoutEnabled.value ? useCartStore() : null
const localePath = useLocalePath()

const checkoutItems = computed(() => cartStore?.items ?? [])

const taxLabel = computed(() => {
  if (checkout?.isShopifyBridge) return 'Calculated by Shopify at checkout'
  return checkout?.currentStep.value === 'review' ? 'USD 0.00' : 'Calculated at review'
})

const sdkNote = computed(() => {
  if (!checkout) return ''
  if (checkout.isShopifyBridge) return ''
  const missing: string[] = []
  if (!checkout.sdkStatus.value.stripeReady) missing.push('Stripe publishable key')
  if (!checkout.sdkStatus.value.paypalReady) missing.push('PayPal client ID')
  return missing.length
    ? `${missing.join(' and ')} not configured; mock sessions remain available.`
    : ''
})

async function continueCheckout() {
  if (!checkout) return
  if (checkout.currentStep.value !== 'review') {
    await checkout.goToNextStep()
    return
  }

  if (checkout.isShopifyBridge) {
    const result = await checkout.prepareShopifyCheckout()
    if (result) await navigateTo(result.checkoutUrl, { external: true })
    return
  }

  const order = await checkout.placeOrder()
  if (order) {
    await navigateTo(localePath(buildPaymentSuccessPath(order)))
  }
}

onMounted(async () => {
  if (!checkoutEnabled.value || !checkout || !cartStore) return
  cartStore.hydrate()
  await checkout.loadShippingMethods()
})

useSeoMeta({
  title: () => checkoutEnabled.value ? 'Checkout' : 'Checkout unavailable',
  description: () => checkoutEnabled.value
    ? 'Complete your OZERO order securely.'
    : 'Checkout is not currently available for this market.',
  robots: 'noindex,nofollow',
})

definePageMeta({
  layout: false,
})
</script>
