<template>
  <aside class="border border-neutral-200 bg-white p-5">
    <div class="flex items-baseline justify-between gap-4">
      <h2 class="text-xl font-semibold text-neutral-950">{{ $t('commerce.checkout.orderSummary') }}</h2>
      <p class="text-sm text-neutral-600">
        {{ itemCount }} {{ $t('copy.item_186edwm') }}{{ itemCount === 1 ? '' : 's' }}
      </p>
    </div>

    <div class="mt-4 max-h-56 space-y-4 overflow-y-auto border-t border-neutral-200 pt-4">
      <article
        v-for="item in items"
        :key="item.skuId"
        class="grid grid-cols-[72px_minmax(0,1fr)_auto] gap-3"
      >
        <NuxtImg
          v-if="item.image"
          :src="item.image"
          :alt="item.title"
          class="size-[72px] bg-neutral-100 object-cover"
        />
        <div v-else class="size-[72px] bg-neutral-100" />

        <div class="min-w-0">
          <h3 class="truncate text-sm font-semibold text-neutral-950">{{ item.title }}</h3>
          <p v-if="item.color" class="mt-1 text-sm text-neutral-600">{{ $t('commerce.product.color') }} {{ item.color }}</p>
          <p v-if="item.size" class="text-sm text-neutral-600">{{ $t('commerce.product.size') }} {{ item.size }}</p>
          <p v-if="!item.color && !item.size && item.variant" class="mt-1 text-sm text-neutral-600">{{ item.variant }}</p>
          <p class="mt-1 text-sm text-neutral-600">{{ $t('commerce.product.quantity') }} {{ item.quantity }}</p>
        </div>

        <p class="text-sm font-semibold text-neutral-950">
          {{ format(item.price * item.quantity, item.currency) }}
        </p>
      </article>
    </div>

    <dl class="mt-5 space-y-3 border-t border-neutral-200 pt-5 text-sm">
      <div class="flex items-center justify-between">
        <dt class="text-neutral-600">{{ $t('commerce.cart.subtotal') }}</dt>
        <dd class="font-medium text-neutral-950">{{ format(summary.subtotal, summary.currency) }}</dd>
      </div>
      <div v-if="summary.discount > 0" class="flex items-center justify-between">
        <dt class="text-neutral-600">{{ $t('commerce.cart.discount') }}</dt>
        <dd class="font-medium text-neutral-950">-{{ format(summary.discount, summary.currency) }}</dd>
      </div>
      <div class="flex items-center justify-between">
        <dt class="text-neutral-600">{{ $t('commerce.checkout.shipping') }}</dt>
        <dd class="font-medium text-neutral-950">
          {{ summary.shipping > 0 ? format(summary.shipping, summary.currency) : 'FREE' }}
        </dd>
      </div>
      <div class="flex items-center justify-between">
        <dt class="text-neutral-600">{{ $t('commerce.cart.tax') }}</dt>
        <dd class="font-medium text-neutral-950">
          {{ taxLabel }}
        </dd>
      </div>
    </dl>

    <div class="mt-5 flex items-center justify-between border-t border-neutral-200 pt-5">
      <span class="text-base font-semibold text-neutral-950">{{ $t('commerce.checkout.orderTotal') }}</span>
      <span class="text-lg font-semibold text-neutral-950">
        {{ format(summary.total, summary.currency) }}
      </span>
    </div>

    <div class="mt-5 space-y-2">
      <UButton
        block
        color="neutral"
        size="lg"
        :loading="checkoutLoading"
        @click="emit('checkout')"
      >
        {{ $t('commerce.checkout.continueCheckout') }}
      </UButton>
      <UButton
        v-if="showExpressActions"
        block
        class="bg-brand text-white hover:bg-brand/90"
        :loading="expressLoading === 'stripe'"
        @click="emit('express', 'stripe')"
      >
        Stripe Express
      </UButton>
      <UButton
        v-if="showExpressActions"
        block
        class="bg-[#0070ba] text-white hover:bg-[#005ea6]"
        :loading="expressLoading === 'paypal'"
        @click="emit('express', 'paypal')"
      >
        PayPal
      </UButton>
    </div>

    <p v-if="sdkNote" class="mt-3 text-xs leading-5 text-neutral-500">
      {{ sdkNote }}
    </p>
  </aside>
</template>

<script setup lang="ts">
import type { CartItem } from '~~/types/cart'
import type { CheckoutPaymentProvider, CheckoutSummary } from '~~/types/checkout'

const { format } = useCurrency()

const props = withDefaults(defineProps<{
  items: CartItem[]
  summary: CheckoutSummary
  expressLoading?: CheckoutPaymentProvider | null
  checkoutLoading?: boolean
  taxLabel?: string
  sdkNote?: string
  showExpressActions?: boolean
}>(), {
  expressLoading: null,
  checkoutLoading: false,
  taxLabel: 'Calculated at review',
  sdkNote: '',
  showExpressActions: true,
})

const emit = defineEmits<{
  checkout: []
  express: [provider: CheckoutPaymentProvider]
}>()

const itemCount = computed(() => props.items.reduce((total, item) => total + item.quantity, 0))
</script>
