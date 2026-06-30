<template>
  <section class="container py-10">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-950">Cart</h1>
        <p v-if="cart.cartStore.items.length" class="mt-2 text-sm text-neutral-500">
          {{ cart.cartStore.count }} item{{ cart.cartStore.count === 1 ? '' : 's' }} ready for checkout
        </p>
      </div>
      <UButton variant="ghost" color="neutral" to="/collections" leading-icon="i-lucide-arrow-left">
        Continue shopping
      </UButton>
    </div>

    <EmptyState
      v-if="!cart.cartStore.items.length"
      icon="i-lucide-shopping-cart"
      title="Your cart is empty"
      description="Browse our products and add something you love."
      class="mt-10"
    >
      <template #action>
        <UButton color="neutral" to="/collections">Continue shopping</UButton>
      </template>
    </EmptyState>

    <template v-else>
      <div class="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div class="space-y-5">
          <CartReconNotice :changes="cart.reconChanges.value" />
          <CartFreeShipBar
            :amount-to-free-ship="cart.amountToFreeShip.value"
            :progress="cart.freeShipProgress.value"
            :currency="cart.currency.value"
          />

          <div class="border-t border-neutral-200">
            <CartLineItem
              v-for="item in cart.cartStore.items"
              :key="item.skuId"
              :item="item"
              @update-quantity="cart.cartStore.updateQuantity"
              @remove="removeItem"
            />
          </div>
        </div>

        <div class="space-y-5 lg:sticky lg:top-24">
          <CartCouponForm
            :coupon-code="cart.couponCode.value"
            :applied-coupon="cart.appliedCoupon.value"
            :error="cart.couponError.value"
            :loading="cart.couponLoading.value"
            @update:coupon-code="setCouponCode"
            @apply="cart.applyCoupon"
            @remove="cart.removeCoupon"
          />
          <CartSummary
            :subtotal="cart.cartStore.subtotal"
            :discount="cart.discountTotal.value"
            :shipping="cart.shippingFee.value"
            :total="cart.grandTotal.value"
            :currency="cart.currency.value"
            :loading="checkoutLoading"
            :express-loading="checkoutFlow.expressLoading.value"
            @checkout="checkout"
            @express="checkoutFlow.startExpressCheckout"
          />
        </div>
      </div>

      <CartRecommendations
        :products="cart.recommendations.value"
        @add="addRecommendedProduct"
      />
    </template>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

const cart = useCart()
const checkoutFlow = useCheckout()
const notify = useNotify()
const checkoutLoading = ref(false)

function setCouponCode(value: string) {
  cart.couponCode.value = value
}

function removeItem(skuId: string) {
  const item = cart.cartStore.items.find(i => i.skuId === skuId)
  cart.cartStore.removeItem(skuId)
  if (item) notify.success(`Removed ${item.title} from cart`)
}

function addRecommendedProduct(product: ProductCard) {
  cart.cartStore.addItem({
    id: product.id,
    productId: product.id,
    skuId: product.id,
    title: product.title,
    quantity: 1,
    price: product.price,
    image: product.image,
    variant: '',
    currency: product.currency,
    originalPrice: product.originalPrice,
  })
  notify.success(`Added ${product.title} to cart`)
}

async function checkout() {
  checkoutLoading.value = true
  try {
    await cart.proceedToCheckout()
  } finally {
    checkoutLoading.value = false
  }
}

onMounted(async () => {
  cart.cartStore.hydrate()

  await Promise.all([
    cart.loadShipping(),
    cart.loadRecommendations(),
  ])

  if (cart.cartStore.items.length) {
    await cart.reconcile()
  }
})

useSeoMeta({
  title: 'Cart',
  description: 'Review the items in your shopping cart before checkout.',
  robots: 'noindex,nofollow',
})
</script>
