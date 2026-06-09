import type { CartItem } from '~~/types/cart'

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])
  const isOpen = ref(false)

  const count = computed(() => items.value.reduce((total, item) => total + item.quantity, 0))
  const subtotal = computed(() => items.value.reduce((total, item) => total + item.price * item.quantity, 0))

  function open() {
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
  }

  // TODO(phase2): 仅内存态,刷新即丢。Phase 2 加 localStorage 持久化。
  function addItem(item: CartItem) {
    const existing = items.value.find(i => i.skuId === item.skuId)
    if (existing) {
      existing.quantity += item.quantity
    } else {
      items.value.push({ ...item })
    }
    open()
  }

  function removeItem(skuId: string) {
    items.value = items.value.filter(i => i.skuId !== skuId)
  }

  return { items, isOpen, count, subtotal, open, close, addItem, removeItem }
})
