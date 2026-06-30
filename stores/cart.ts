import type { CartItem } from '~~/types/cart'
import { clampCartQuantity } from '~~/utils/cart'
import { computed, getCurrentInstance, onMounted, ref, watch } from 'vue'
import { defineStore } from 'pinia'

const CART_STORAGE_KEY = 'ozero_cart_v1'

function readPersistedItems(): CartItem[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}')
    return Array.isArray(parsed?.items) ? parsed.items : []
  } catch {
    return []
  }
}

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])
  const isOpen = ref(false)
  let hydrated = false

  const count = computed(() => items.value.reduce((total, item) => total + item.quantity, 0))
  const subtotal = computed(() => items.value.reduce((total, item) => total + item.price * item.quantity, 0))

  function hydrate() {
    if (hydrated) return
    hydrated = true
    items.value = readPersistedItems()
  }

  if (typeof localStorage !== 'undefined') {
    if (getCurrentInstance()) onMounted(hydrate)
    else hydrate()

    watch(items, (value) => {
      if (!hydrated) return
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items: value }))
    }, { deep: true })
  }

  function open() {
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
  }

  function addItem(item: CartItem) {
    const existing = items.value.find(i => i.skuId === item.skuId)
    if (existing) {
      existing.quantity = clampCartQuantity(existing.quantity + item.quantity, item.maxQuantity ?? existing.maxQuantity)
      existing.maxQuantity = item.maxQuantity ?? existing.maxQuantity
    } else {
      items.value.push({
        ...item,
        quantity: clampCartQuantity(item.quantity, item.maxQuantity),
      })
    }
    open()
  }

  function updateQuantity(skuId: string, quantity: number) {
    const item = items.value.find(i => i.skuId === skuId)
    if (!item) return

    const nextQuantity = clampCartQuantity(quantity, item.maxQuantity)
    if (nextQuantity <= 0) {
      removeItem(skuId)
      return
    }

    item.quantity = nextQuantity
  }

  function removeItem(skuId: string) {
    items.value = items.value.filter(i => i.skuId !== skuId)
  }

  function clear() {
    items.value = []
  }

  return { items, isOpen, count, subtotal, hydrate, open, close, addItem, updateQuantity, removeItem, clear }
})
