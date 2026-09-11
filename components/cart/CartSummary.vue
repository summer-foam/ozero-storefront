<template>
  <aside class="space-y-5">
    <h2 class="text-2xl font-semibold text-neutral-950">{{ $t('commerce.cart.summary') }}</h2>

    <!-- <div class="flex items-center gap-2 border border-neutral-200 bg-white px-4 py-3 text-xs font-semibold text-neutral-950">
      <span class="inline-flex size-7 items-center justify-center bg-neutral-950 text-white">
        <UIcon name="i-lucide-gift" class="size-4" />
      </span>
      <span>If you have a gift card, use it at checkout.</span>
    </div> -->

    <div class="border-neutral-200 bg-white">
      <dl class="divide-y divide-neutral-200 text-sm">
        <div class="flex items-center justify-between py-3">
          <dt class="text-neutral-950">{{ $t('commerce.cart.subtotal') }}</dt>
          <dd class="font-medium text-neutral-950">{{ format(subtotal, currency) }}</dd>
        </div>
        <div
          v-if="discount > 0"
          class="flex items-center justify-between py-3"
        >
          <dt class="text-neutral-950">{{ $t('commerce.cart.discount') }}</dt>
          <dd class="font-medium text-neutral-950">-{{ format(discount, currency) }}</dd>
        </div>
        <div class="flex items-center justify-between py-3">
          <dt class="flex items-center gap-1 text-neutral-950">
            {{ $t('commerce.checkout.shipping') }}
            <UIcon name="i-lucide-info" class="size-3.5 text-neutral-500" aria-hidden="true" />
          </dt>
          <dd class="font-medium text-neutral-950">{{ shippingLabel }}</dd>
        </div>
        <div class="flex items-center justify-between py-3">
          <dt class="flex items-center gap-1 text-neutral-950">
            {{ $t('commerce.cart.tax') }}
            <UIcon name="i-lucide-info" class="size-3.5 text-neutral-500" aria-hidden="true" />
          </dt>
          <dd class="text-right text-neutral-950">{{ $t('copy.calculatedAtCheckout_1uw3st2') }}</dd>
        </div>
      </dl>

      <div class="flex items-center justify-between border-t border-neutral-200 py-4">
        <span class="font-semibold text-neutral-950">{{ $t('commerce.cart.estimatedTotal') }}</span>
        <span class="text-base font-semibold text-neutral-950">
          {{ total == null ? '\u2014' : `${currency} ${format(total, currency)}` }}
        </span>
      </div>
      <p class="pb-1 text-xs text-neutral-500">{{ $t('commerce.cart.estimatedNote') }}</p>
    </div>

    <p v-if="updating" role="status" aria-live="polite" class="text-sm text-neutral-600">
      {{ $t('commerce.cart.updating') }}
    </p>
    <p v-if="syncError" role="alert" class="text-sm text-red-600">
      {{ $t('commerce.cart.syncFailed') }}
    </p>

    <div class="grid gap-2">
      <UButton
        block
        size="lg"
        class="h-13 bg-brand font-semibold tracking-wide text-white hover:bg-brand/90"
        :loading="loading"
        :disabled="checkoutDisabled"
        @click="emit('checkout')"
      >
        {{ $t('copy.checkout_1svjaex') }}
      </UButton>
    </div>
  </aside>
</template>

<script setup lang="ts">
const { format } = useCurrency()
const { t } = useI18n()

const props = defineProps<{
  subtotal: number
  discount: number
  shipping: number | null
  total: number | null
  currency: string
  loading?: boolean
  updating?: boolean
  syncError?: boolean
}>()

const emit = defineEmits<{
  checkout: []
}>()

const shippingLabel = computed(() => {
  if (props.shipping == null) return t('commerce.cart.shippingAtCheckout')
  return props.shipping > 0
    ? format(props.shipping, props.currency)
    : t('commerce.cart.shippingFree')
})
const checkoutDisabled = computed(() => props.loading || props.updating || props.syncError || props.total == null)
</script>
