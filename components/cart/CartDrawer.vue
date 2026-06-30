<template>
  <USlideover v-model:open="drawerOpen" title="Cart" :ui="{ content: 'max-w-md' }">
    <template #body>
      <EmptyState
        v-if="!cartStore.items.length"
        icon="i-lucide-shopping-cart"
        title="Your cart is empty"
        description="Browse our products and add something you love."
        class="py-16"
      >
        <template #action>
          <UButton color="neutral" @click="goToCollections">Continue shopping</UButton>
        </template>
      </EmptyState>
      <ul v-else class="divide-y divide-neutral-200">
        <li
          v-for="item in cartStore.items"
          :key="item.skuId"
          class="flex items-start justify-between gap-3 py-4"
        >
          <NuxtImg
            v-if="item.image"
            :src="item.image"
            :alt="item.title"
            class="size-16 shrink-0 bg-neutral-100 object-cover"
          />
          <div v-else class="size-16 shrink-0 bg-neutral-100" />

          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium">{{ item.title }}</p>
            <p v-if="item.variant" class="mt-1 text-xs text-neutral-500">{{ item.variant }}</p>
            <QuantityStepper
              :model-value="item.quantity"
              :max="item.maxQuantity ?? 10"
              class="mt-3"
              @update:model-value="cartStore.updateQuantity(item.skuId, $event)"
            />
          </div>
          <div class="flex flex-col items-end gap-1">
            <span class="text-sm">{{ format(item.price * item.quantity, item.currency) }}</span>
            <button
              type="button"
              :aria-label="`Remove ${item.title}`"
              class="text-xs text-neutral-400 underline hover:text-neutral-900"
              @click="removeItem(item)"
            >
              Remove
            </button>
          </div>
        </li>
      </ul>
    </template>

    <template #footer>
      <div v-if="cartStore.items.length" class="w-full">
        <div class="mb-3 flex items-center justify-between text-sm">
          <span class="text-neutral-500">Subtotal</span>
          <span class="font-semibold">{{ format(cartStore.subtotal, cartStore.items[0]?.currency) }}</span>
        </div>
        <UButton block color="neutral" @click="goToCheckout">Checkout</UButton>
      </div>
    </template>
  </USlideover>
</template>

<script setup lang="ts">
import type { CartItem } from '~~/types/cart'

const { format } = useCurrency()
const cartStore = useCartStore()
const notify = useNotify()

onMounted(() => {
  cartStore.hydrate()
})

const drawerOpen = computed({
  get: () => cartStore.isOpen,
  set: (value) => {
    if (value) cartStore.open()
    else cartStore.close()
  },
})

function removeItem(item: CartItem) {
  cartStore.removeItem(item.skuId)
  notify.success(`Removed ${item.title} from cart`)
}

function goToCollections() {
  cartStore.close()
  navigateTo('/collections')
}

function goToCheckout() {
  cartStore.close()
  navigateTo('/checkout')
}
</script>
