<template>
  <aside class="border border-neutral-200 p-5">
    <h2 class="text-base font-semibold text-neutral-950">Order summary</h2>

    <dl class="mt-5 space-y-3 text-sm">
      <div class="flex items-center justify-between">
        <dt class="text-neutral-500">Subtotal</dt>
        <dd class="font-medium text-neutral-950">{{ format(subtotal, currency) }}</dd>
      </div>
      <div class="flex items-center justify-between">
        <dt class="text-neutral-500">Discount</dt>
        <dd class="font-medium text-neutral-950">-{{ format(discount, currency) }}</dd>
      </div>
      <div class="flex items-center justify-between">
        <dt class="text-neutral-500">Estimated shipping</dt>
        <dd class="font-medium text-neutral-950">{{ format(shipping, currency) }}</dd>
      </div>
    </dl>

    <div class="mt-5 flex items-center justify-between border-t border-neutral-200 pt-5">
      <span class="text-base font-semibold text-neutral-950">Total</span>
      <span class="text-lg font-semibold text-neutral-950">{{ format(total, currency) }}</span>
    </div>

    <UButton
      block
      color="neutral"
      size="lg"
      class="mt-5"
      icon="i-lucide-lock"
      :loading="loading"
      @click="emit('checkout')"
    >
      Checkout
    </UButton>
  </aside>
</template>

<script setup lang="ts">
const { format } = useCurrency()

defineProps<{
  subtotal: number
  discount: number
  shipping: number
  total: number
  currency: string
  loading?: boolean
}>()

const emit = defineEmits<{ checkout: [] }>()
</script>
