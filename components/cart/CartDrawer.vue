<template>
  <USlideover v-model:open="drawerOpen" :title="$t('common.actions.cart')" :ui="{ content: 'max-w-md' }">
    <template #body>
      <StorefrontMarketNotice class="mb-4" @retry="cartStore.ensureCurrentMarket()" />
      <EmptyState
        v-if="!cartStore.items.length"
        icon="i-lucide-shopping-cart"
        :title="$t('commerce.cart.empty')"
        description="Browse our products and add something you love."
        class="py-16"
      >
        <template #action>
          <UButton color="neutral" @click="goToHome">{{ $t('common.actions.continueShopping') }}</UButton>
        </template>
      </EmptyState>
      <div v-else class="border-t border-neutral-200">
        <CartLineItem
          v-for="item in cartStore.items"
          :key="item.skuId"
          :item="item"
          compact
          @update-quantity="cartStore.updateQuantity"
          @remove="removeItem"
        />
      </div>
    </template>

    <template #footer>
      <div v-if="cartStore.items.length" class="w-full">
        <div class="mb-3 flex items-center justify-between text-sm">
          <span class="text-neutral-500">{{ $t('commerce.cart.subtotal') }}</span>
          <span class="font-semibold">{{ format(cartStore.subtotal, cartStore.items[0]?.currency) }}</span>
        </div>
        <UButton block color="neutral" @click="goToCart">{{ $t('commerce.cart.viewBag') }}</UButton>
      </div>
    </template>
  </USlideover>
</template>

<script setup lang="ts">
const { format } = useCurrency()
const cartStore = useCartStore()
const localePath = useLocalePath()
const notify = useNotify()

useAnalyticsCartView({
  surface: 'drawer',
  active: () => cartStore.isOpen,
  ready: () => !cartStore.updating && !cartStore.syncError,
  items: () => cartStore.items,
})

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

function removeItem(skuId: string) {
  const item = cartStore.items.find(i => i.skuId === skuId)
  cartStore.removeItem(skuId)
  if (item) notify.success(`Removed ${item.title} from cart`)
}

function goToHome() {
  cartStore.close()
  navigateTo(localePath('/'))
}

function goToCart() {
  cartStore.close()
  navigateTo(localePath('/cart'))
}
</script>
