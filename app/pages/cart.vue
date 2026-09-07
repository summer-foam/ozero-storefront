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

      <template v-else>
        <div class="mt-4 grid gap-10 lg:grid-cols-[minmax(0,800px)_446px] lg:items-start lg:justify-between">
          <div>
            <section class="bg-white">
              <div class="flex flex-wrap items-center gap-3 border-b border-neutral-200 px-3 py-4 text-sm">
                <UIcon name="i-lucide-truck" class="size-5 text-neutral-950" />
                <span class="font-semibold text-neutral-950">{{ $t('copy.shipItems_lrnj47') }}</span>
                <span class="h-5 w-px bg-neutral-300" />
                <span class="text-neutral-950">{{ $t('commerce.cart.freeShipping') }}</span>
              </div>

              <!-- <div class="flex items-center gap-3 border-b border-neutral-200 bg-neutral-200 px-3 py-4 text-sm font-semibold text-neutral-950">
                <UIcon name="i-lucide-timer" class="size-5" />
                <span>These items are going fast! Checkout now to get your gear.</span>
              </div> -->

              <CartReconNotice :changes="cart.reconChanges.value" />

              <div class="border-b border-neutral-200">
                <CartLineItem
                  v-for="item in cart.cartStore.items"
                  :key="item.skuId"
                  :item="item"
                  @update-quantity="cart.cartStore.updateQuantity"
                  @remove="removeItem"
                  @save="saveForLater"
                  @edit="editItem"
                />
              </div>
            </section>

            <section
              v-if="cart.recommendationsLoading.value"
              class="mt-12"
              :aria-label="$t('copy.loadingRecommendedAdditions_1c098rx')"
            >
              <div class="mb-5 flex items-center justify-between gap-4">
                <SkeletonBlock class="h-6 w-48 rounded" />
                <SkeletonBlock class="h-9 w-24 rounded" />
              </div>
              <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div v-for="n in 4" :key="n" class="space-y-3">
                  <ProductCardSkeleton />
                  <SkeletonBlock class="h-9 w-full rounded" />
                </div>
              </div>
            </section>

            <CartRecommendations
              v-else-if="cart.recommendations.value.length"
              :products="cart.recommendations.value"
              @add="addRecommendation"
            />

            <section class="mt-8 border-t border-neutral-400 pt-7">
              <h2 class="text-2xl font-semibold text-neutral-950">{{ $t('commerce.cart.savedItems') }}</h2>
              <div class="mt-3 flex items-center gap-3 border border-neutral-200 bg-white px-4 py-4 text-sm text-neutral-950">
                <UIcon name="i-lucide-circle-user-round" class="size-5 shrink-0" />
                <p>
                  <NuxtLinkLocale to="/account" class="font-semibold underline underline-offset-4">{{ $t('copy.signIn_w9nig3') }}</NuxtLinkLocale>
                  {{ $t('copy.or_puzibo') }}
                  <NuxtLinkLocale to="/account" class="font-semibold underline underline-offset-4">{{ $t('copy.joinMembership_1s7chcj') }}</NuxtLinkLocale>
                  {{ $t('copy.toEasilySaveYourItemsForLater_14mlngu') }}
                </p>
              </div>
            </section>
          </div>

          <div class="space-y-5 lg:sticky lg:top-24">
            <SkeletonBlock
              v-if="shippingLoading"
              class="h-24 w-full rounded"
            />
            <CartFreeShipBar
              v-else-if="cart.freeShipThreshold.value > 0"
              :amount-to-free-ship="cart.amountToFreeShip.value"
              :progress="cart.freeShipProgress.value"
              :currency="displayCurrency"
            />

            <CartCouponForm
              v-model:coupon-code="cart.couponCode.value"
              :applied-coupon="cart.appliedCoupon.value"
              :error="cart.couponError.value"
              :loading="cart.couponLoading.value"
              @apply="cart.applyCoupon"
              @remove="cart.removeCoupon"
            />

            <CartSummary
              :subtotal="cart.cartStore.subtotal"
              :discount="cart.discountTotal.value"
              :shipping="cart.shippingFee.value"
              :total="cart.grandTotal.value"
              :currency="displayCurrency"
              :loading="checkoutLoading"
              :express-loading="checkoutFlow.expressLoading.value"
              @checkout="checkout"
              @express="startExpressCheckout"
            />
          </div>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { CheckoutPaymentProvider } from '~~/types/checkout'
import type { ProductCard } from '~~/types/product'

const cart = useCart()
const checkoutFlow = useCheckout()
const notify = useNotify()
const localePath = useLocalePath()
const checkoutLoading = ref(false)
const initializing = ref(true)
const shippingLoading = ref(false)
const itemCountLabel = computed(() => `${cart.cartStore.count} Item${cart.cartStore.count === 1 ? '' : 's'}`)
const displayCurrency = computed(() => cart.cartStore.items[0]?.currency ?? cart.currency.value)

function removeItem(skuId: string) {
  const item = cart.cartStore.items.find(i => i.skuId === skuId)
  cart.cartStore.removeItem(skuId)
  if (item) notify.success(`Removed ${item.title} from cart`)
}

function saveForLater(skuId: string) {
  const item = cart.cartStore.items.find(i => i.skuId === skuId)
  notify.info('Sign in to save items for later', {
    description: item ? `${item.title} can be saved after membership login.` : undefined,
  })
}

function editItem() {
  notify.info('Edit options will be connected with SKU selection in phase 2.')
}

// Recommendation cards carry no SKU/variant, so we route to the PDP for
// size/color selection instead of fabricating an incomplete CartItem.
function addRecommendation(product: ProductCard) {
  navigateTo(localePath(`/product/${product.slug}`))
}

async function checkout() {
  checkoutLoading.value = true
  try {
    await cart.proceedToCheckout()
  } finally {
    checkoutLoading.value = false
  }
}

async function startExpressCheckout(provider: CheckoutPaymentProvider) {
  await checkoutFlow.startExpressCheckout(provider)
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

  if (!cart.cartStore.items.length) {
    initializing.value = false
    return
  }

  try {
    await Promise.all([
      loadShippingWithState(),
      cart.loadRecommendations(),
    ])

    if (cart.cartStore.items.length) {
      await cart.reconcile()
    }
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
