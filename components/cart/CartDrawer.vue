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
          <div class="min-w-0">
            <p class="truncate text-sm font-medium">{{ item.title }}</p>
            <p class="mt-1 text-xs text-neutral-500">Quantity {{ item.quantity }}</p>
          </div>
          <div class="flex flex-col items-end gap-1">
            <span class="text-sm">{{ format(item.price * item.quantity) }}</span>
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
          <span class="font-semibold">{{ format(cartStore.subtotal) }}</span>
        </div>
        <UButton block color="neutral" @click="goToCheckout">Checkout</UButton>
      </div>
    </template>
  </USlideover>
</template>

<script setup lang="ts">
import type { CartItem } from '~~/types/cart'

// TODO(phase2): CartItem 暂无 currency 字段,价格统一走显示币种(useCurrency)。
// 引入多币种时给 CartItem 加 currency,并改用 format(x, item.currency)。
const { format } = useCurrency()
const cartStore = useCartStore()
const notify = useNotify()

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
