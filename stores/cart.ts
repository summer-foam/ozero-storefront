import type { CartItem } from '~~/types/cart'

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])
  const isOpen = ref(false)

  const count = computed(() => items.value.reduce((total, item) => total + item.quantity, 0))

  function open() {
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
  }

  return {
    items,
    isOpen,
    count,
    open,
    close
  }
})
