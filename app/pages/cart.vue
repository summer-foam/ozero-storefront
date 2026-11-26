<template>
  <CartPageSkeleton v-if="initializing" />

  <section v-else class="py-8 md:py-10">
    <div class="container">
      <div class="mb-5 flex max-w-[800px] flex-wrap items-center justify-between gap-4">
        <h1 class="text-3xl font-semibold text-neutral-950">
          {{ $t('commerce.cart.myBag') }} <span class="text-2xl font-normal">({{ itemCountLabel }})</span>
        </h1>
        <p v-if="cart.cartStore.items.length" class="text-2xl font-semibold text-neutral-950">
          {{ cart.format(cart.cartStore.subtotal, displayCurrency) }}
        </p>
      </div>

      <UButton variant="ghost" color="neutral" :to="localePath('/')" leading-icon="i-lucide-arrow-left">
        {{ $t('common.actions.continueShopping') }}
      </UButton>

      <UAlert
        v-if="cart.checkoutError.value"
        class="mt-5"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        :description="cart.checkoutError.value"
      />

      <StorefrontMarketNotice class="mt-5" @retry="cart.refreshCart" />

      <EmptyState
        v-if="!cart.cartStore.items.length"
        icon="i-lucide-shopping-cart"
        :title="$t('commerce.cart.empty')"
        description="Browse our products and add something you love."
        class="mt-10 bg-white"
      >
        <template #action>
          <UButton color="neutral" :to="localePath('/')">{{ $t('common.actions.continueShopping') }}</UButton>
        </template>
      </EmptyState>

      <p v-if="actions.saveError.value" role="alert" class="mt-5 text-sm text-red-700">{{ $t(actions.saveError.value) }}</p>

      <template v-if="cart.cartStore.items.length">
        <div class="mt-4 grid gap-x-10 lg:grid-cols-[minmax(0,800px)_446px] lg:items-start lg:justify-between">
          <div class="min-w-0 lg:col-start-1 lg:row-start-1">
            <section class="bg-white">
              <div class="flex flex-wrap items-center gap-3 border-b border-neutral-200 px-3 py-4 text-sm">
                <UIcon name="i-lucide-truck" class="size-5 text-neutral-950" />
                <span class="font-semibold text-neutral-950">{{ $t('copy.shipItems_lrnj47') }}</span>
                <span class="h-5 w-px bg-neutral-300" />
                <span class="text-neutral-950">{{ shippingMessage }}</span>
              </div>

              <!-- <div class="flex items-center gap-3 border-b border-neutral-200 bg-neutral-200 px-3 py-4 text-sm font-semibold text-neutral-950">
                <UIcon name="i-lucide-timer" class="size-5" />
                <span>These items are going fast! Checkout now to get your gear.</span>
              </div> -->

              <CartReconNotice :changes="cart.reconChanges.value" />

              <div
                class="border-b border-neutral-200"
                :class="{ 'pointer-events-none opacity-60': actions.blocked.value }"
                :aria-busy="cart.checkoutLoading.value || actions.busy.value || cart.cartStore.updating"
                :inert="actions.blocked.value"
              >
                <CartLineItem
                  v-for="item in cart.cartStore.items"
                  :key="item.id"
                  :item="item"
                  :save-disabled="useMock || !isShopifyProductId(item.productId)"
                  @update-quantity="cart.cartStore.updateQuantity"
                  @remove="removeItem(item.id)"
                  @save="actions.saveForLater(item.id)"
                  @edit="actions.openEditor(item.id)"
                />
              </div>
            </section>

          </div>

          <div class="mt-8 space-y-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-start">
            <SkeletonBlock
              v-if="useMock && shippingLoading"
              class="h-24 w-full rounded"
            />
            <CartFreeShipBar
              v-else-if="cart.freeShipThreshold.value > 0"
              :amount-to-free-ship="cart.amountToFreeShip.value"
              :progress="cart.freeShipProgress.value"
              :currency="displayCurrency"
              :country-code="useMock ? undefined : cart.shippingFlow.progress.value?.countryCode"
            />

            <CartShippingEstimator
              v-if="!useMock && cart.shippingFlow.policy.value.mode === 'dynamic'"
              v-model:address="cart.shippingFlow.address.value"
              :estimate="cart.shippingFlow.estimate.value"
              :loading="cart.shippingFlow.estimating.value"
              :selecting="cart.shippingFlow.selecting.value"
              :saved-addresses="cart.shippingFlow.savedAddresses.value"
              :disabled="cart.checkoutLoading.value || cart.cartStore.updating || actions.busy.value || !cart.checkoutReady.value"
              @open="cart.shippingFlow.loadSavedAddresses"
              @use-saved-address="cart.shippingFlow.applySavedAddress"
              @estimate="cart.shippingFlow.estimateShipping"
              @select-option="cart.shippingFlow.selectOption"
            />

            <CartSummary
              :subtotal="cart.cartStore.subtotal"
              :discount="cart.discountTotal.value"
              :shipping="cart.shippingFee.value"
              :total="cart.displayTotal.value"
              :shipping-estimate="useMock ? undefined : cart.shippingFlow.estimate.value"
              :merchandise-only="cart.merchandiseOnly.value"
              :can-checkout="cart.checkoutReady.value"
              :currency="displayCurrency"
              :loading="cart.checkoutLoading.value"
              :updating="cart.cartStore.updating || actions.busy.value"
              :sync-error="cart.cartStore.syncError"
              @checkout="checkout"
            >
              <template #promotion>
                <CartCouponForm
                  v-model:coupon-code="cart.couponCode.value"
                  :discount-codes="cart.discountCodes.value"
                  :error="cart.couponError.value"
                  :loading="cart.couponLoading.value"
                  :disabled="cart.checkoutLoading.value || cart.cartStore.updating || actions.busy.value"
                  @apply="cart.applyCoupon"
                  @remove="cart.removeCoupon"
                />
              </template>
            </CartSummary>

            <div v-if="kit.enabled && checkoutInProgress" class="space-y-2 text-sm text-neutral-600" aria-live="polite">
              <p>{{ $t('commerce.checkoutKit.states.active') }}</p>
              <div class="flex flex-wrap gap-x-4 gap-y-2">
                <button type="button" class="underline underline-offset-4" @click="kit.focus">{{ $t('commerce.checkoutKit.focus') }}</button>
                <button type="button" class="underline underline-offset-4" @click="kit.cancel">{{ $t('commerce.checkoutKit.cancel') }}</button>
              </div>
            </div>
            <div v-if="kit.enabled && checkoutNeedsHelp" class="space-y-2 text-sm" role="alert">
              <p class="text-neutral-600">{{ $t('commerce.checkoutKit.states.unconfirmed') }}</p>
              <button type="button" class="underline underline-offset-4" @click="kit.standard">{{ $t('commerce.checkoutKit.standard') }}</button>
            </div>
          </div>

          <section
            v-if="cart.recommendationsLoading.value"
            class="mt-12 min-w-0 lg:col-start-1 lg:row-start-2"
            :aria-label="$t('copy.loadingRecommendedAdditions_1c098rx')"
          >
            <div class="mb-5 flex items-center justify-between gap-4">
              <SkeletonBlock class="h-6 w-48 rounded" />
              <SkeletonBlock class="h-9 w-24 rounded" />
            </div>
            <div class="-mx-2 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-2 px-2 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-x-visible lg:px-0 lg:pb-0">
              <div v-for="n in 4" :key="n" class="flex min-w-0 w-[72vw] flex-none snap-start flex-col gap-3 sm:w-72 lg:w-auto">
                <ProductCardSkeleton />
                <SkeletonBlock class="mt-auto h-9 w-full rounded" />
              </div>
            </div>
          </section>

          <CartRecommendations
            v-else-if="cart.recommendations.value.length"
            class="min-w-0 lg:col-start-1 lg:row-start-2"
            :products="cart.recommendations.value"
            @add="addRecommendation"
          />
        </div>
      </template>

      <section class="mt-8 max-w-[800px] border-t border-neutral-400 pt-7">
        <h2 class="text-2xl font-semibold text-neutral-950">{{ $t('commerce.cart.savedItems') }}</h2>
        <p v-if="!useMock" class="mt-3 text-sm text-neutral-600">{{ $t(actions.wishlist.store.authenticated ? 'commerce.wishlist.accountSaved' : 'commerce.wishlist.guestSaved') }}</p>
        <UButton class="mt-4" color="neutral" variant="outline" :to="localePath('/account/favorites')">{{ $t('commerce.cart.actions.viewWishlist') }}</UButton>
      </section>

      <CartVariantEditor
        :open="Boolean(actions.editingItem.value)"
        :item="actions.editingItem.value"
        :product="actions.product.value"
        :loading="actions.loading.value"
        :busy="actions.busy.value || cart.checkoutLoading.value || cart.cartStore.updating"
        :error="actions.editError.value"
        :sync-error="cart.cartStore.syncError"
        @close="actions.closeEditor"
        @retry="actions.retryEditor"
        @confirm="actions.confirmVariant"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'
import { isShopifyProductId } from '~~/utils/wishlist'

const cart = useCart()
const kit = useCheckoutKit(cart)
const checkoutInProgress = computed(() => cart.checkoutLoading.value && ['preparing', 'opening', 'active', 'unconfirmed', 'error'].includes(kit.state.value.status))
const checkoutNeedsHelp = computed(() => ['unconfirmed', 'error'].includes(kit.state.value.status))
const actions = useCartItemActions()
const useMock = Boolean(useRuntimeConfig().public.useMock)
const { t } = useI18n()
const shippingMessage = computed(() => {
  if (useMock) return t(cart.shippingFee.value === 0 ? 'commerce.cart.freeShipping' : 'commerce.cart.shippingAtCheckout')
  const estimate = cart.shippingFlow.estimate.value
  if (estimate.status === 'ready' && estimate.amountCents != null) {
    if (estimate.amountCents === 0 && !estimate.isFrom) return t('commerce.cart.freeShipping')
    return t(estimate.isFrom ? 'commerce.cart.shippingEstimate.estimatedFrom' : 'commerce.cart.shippingEstimate.estimated', {
      amount: cart.format(estimate.amountCents / 100, estimate.currency),
    })
  }
  return t('commerce.cart.shippingAtCheckout')
})
const notify = useNotify()
const localePath = useLocalePath()
const initializing = ref(true)
const shippingLoading = ref(false)
const itemCountLabel = computed(() => `${cart.cartStore.count} Item${cart.cartStore.count === 1 ? '' : 's'}`)
const displayCurrency = computed(() => cart.cartStore.currency || cart.cartStore.items[0]?.currency || cart.currency.value)

useAnalyticsCartView({
  surface: 'page',
  active: () => true,
  ready: () => !initializing.value && !cart.cartStore.updating && !cart.cartStore.syncError,
  items: () => cart.cartStore.items,
})

async function removeItem(lineId: string) {
  if (actions.blocked.value) return
  const item = cart.cartStore.items.find(i => i.id === lineId)
  if (item && await cart.cartStore.removeLine(lineId)) notify.success(`Removed ${item.title} from cart`)
}

// Recommendation cards carry no SKU/variant, so we route to the PDP for
// size/color selection instead of fabricating an incomplete CartItem.
function addRecommendation(product: ProductCard) {
  navigateTo(localePath(`/product/${product.slug}`))
}

async function checkout() {
  if (actions.editingItem.value) return
  if (kit.enabled) await kit.start()
  else await cart.proceedToCheckout()
}

async function loadShippingWithState() {
  shippingLoading.value = true
  try {
    await cart.loadShipping()
  } finally {
    shippingLoading.value = false
  }
}

onMounted(async () => {
  cart.cartStore.hydrate()
  await cart.cartStore.waitForCartWrites()

  if (!cart.cartStore.items.length) {
    initializing.value = false
    return
  }

  try {
    // Restore authoritative prices and the current market before optional content.
    // A recommendation failure must not skip cart reconciliation.
    await cart.reconcile()
    await Promise.allSettled([
      loadShippingWithState(),
      cart.loadRecommendations(),
    ])
  } finally {
    initializing.value = false
  }
})

useSeoMeta({
  title: 'Cart',
  description: 'Review the items in your shopping cart before checkout.',
  robots: 'noindex,nofollow',
})
</script>
