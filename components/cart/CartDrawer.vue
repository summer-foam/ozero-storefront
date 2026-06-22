<template>
  <USlideover v-model:open="drawerOpen" title="购物袋" :ui="{ content: 'max-w-md' }">
    <template #body>
      <div v-if="!cartStore.items.length" class="py-16 text-center text-sm text-neutral-500">
        购物袋是空的
      </div>
      <ul v-else class="divide-y divide-neutral-200">
        <li
          v-for="item in cartStore.items"
          :key="item.skuId"
          class="flex items-start justify-between gap-3 py-4"
        >
          <div class="min-w-0">
            <p class="truncate text-sm font-medium">{{ item.title }}</p>
            <p class="mt-1 text-xs text-neutral-500">数量 {{ item.quantity }}</p>
          </div>
          <div class="flex flex-col items-end gap-1">
            <span class="text-sm">{{ formatPriceLabel(item.price * item.quantity, 'HKD') }}</span>
            <button
              type="button"
              :aria-label="`移除 ${item.title}`"
              class="text-xs text-neutral-400 underline hover:text-neutral-900"
              @click="cartStore.removeItem(item.skuId)"
            >
              移除
            </button>
          </div>
        </li>
      </ul>
    </template>

    <template #footer>
      <div v-if="cartStore.items.length" class="w-full">
        <div class="mb-3 flex items-center justify-between text-sm">
          <span class="text-neutral-500">小计</span>
          <span class="font-semibold">{{ formatPriceLabel(cartStore.subtotal, 'HKD') }}</span>
        </div>
        <UButton block color="neutral" @click="goToCheckout">前往结算</UButton>
      </div>
    </template>
  </USlideover>
</template>

<script setup lang="ts">
import { formatPriceLabel } from '~~/utils/price'

// TODO(phase2): 货币硬编码为 HKD;CartItem 暂无 currency 字段。引入多币种时给 CartItem 加 currency。
const cartStore = useCartStore()

const drawerOpen = computed({
  get: () => cartStore.isOpen,
  set: (value) => {
    if (value) cartStore.open()
    else cartStore.close()
  },
})

function goToCheckout() {
  cartStore.close()
  navigateTo('/checkout')
}
</script>
