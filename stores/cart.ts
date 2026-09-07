import type { Cart, CartItem } from '~~/types/cart'
import {
  addShopifyCartLine,
  createShopifyCart,
  getShopifyCart,
  removeShopifyCartLine,
  updateShopifyCartLine,
} from '~~/services/api/shopify-cart'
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

function readPersistedCartId(): string | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}')
    return typeof parsed?.cartId === 'string' ? parsed.cartId : null
  } catch {
    return null
  }
}

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])
  const cartId = ref<string | null>(null)
  const checkoutUrl = ref('')
  const total = ref<number | null>(null)
  const taxTotal = ref<number | null>(null)
  const isOpen = ref(false)
  let hydrated = false

  const count = computed(() => items.value.reduce((total, item) => total + item.quantity, 0))
  const subtotal = computed(() => items.value.reduce((total, item) => total + item.price * item.quantity, 0))

  function hydrate() {
    if (hydrated) return
    hydrated = true
    items.value = readPersistedItems()
    cartId.value = readPersistedCartId()
    if (cartId.value && !useRuntimeConfig().public.useMock) void syncRemoteCart(cartId.value)
  }

  if (typeof localStorage !== 'undefined') {
    if (getCurrentInstance()) onMounted(hydrate)
    else hydrate()

    watch([items, cartId, checkoutUrl], ([value, currentCartId, currentCheckoutUrl]) => {
      if (!hydrated) return
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({
        items: value,
        ...(currentCartId ? { cartId: currentCartId } : {}),
        ...(currentCheckoutUrl ? { checkoutUrl: currentCheckoutUrl } : {}),
      }))
    }, { deep: true })
  }

  function open() {
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
  }

  function addItem(item: CartItem) {
    if (!useRuntimeConfig().public.useMock && item.skuId.startsWith('gid://')) {
      void addShopifyItem(item)
      return
    }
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
    if (!useRuntimeConfig().public.useMock && cartId.value && item.id.startsWith('gid://')) {
      void updateShopifyCartLine(cartId.value, item.id, nextQuantity).then(result => {
        if (result.cart) replaceFromShopify(result.cart)
      }).catch(error => console.error('[shopify cart] quantity update failed', error))
    }
  }

  function removeItem(skuId: string) {
    const item = items.value.find(i => i.skuId === skuId)
    items.value = items.value.filter(i => i.skuId !== skuId)
    if (!useRuntimeConfig().public.useMock && cartId.value && item?.id.startsWith('gid://')) {
      void removeShopifyCartLine(cartId.value, item.id).then(result => {
        if (result.cart) replaceFromShopify(result.cart)
      }).catch(error => console.error('[shopify cart] line removal failed', error))
    }
  }

  function clear() {
    items.value = []
    total.value = null
    taxTotal.value = null
  }

  function replaceFromShopify(cart: Cart) {
    cartId.value = cart.id ?? cartId.value
    checkoutUrl.value = cart.checkoutUrl ?? checkoutUrl.value
    total.value = cart.total ?? null
    taxTotal.value = cart.taxTotal ?? null
    items.value = cart.items
  }

  async function syncRemoteCart(id: string) {
    try {
      const result = await getShopifyCart(id)
      if (result.cart) replaceFromShopify(result.cart)
      else {
        cartId.value = null
        checkoutUrl.value = ''
        items.value = []
      }
    } catch (error) {
      console.error('[shopify cart] restore failed', error)
    }
  }

  async function addShopifyItem(item: CartItem) {
    try {
      const country = useStorefrontMarket().countryCode.value
      const result = cartId.value
        ? await addShopifyCartLine(cartId.value, { variantId: item.skuId, quantity: item.quantity })
        : await createShopifyCart({ variantId: item.skuId, quantity: item.quantity }, country)
      if (result.cart) {
        replaceFromShopify(result.cart)
        open()
      }
    } catch (error) {
      console.error('[shopify cart] add failed', error)
    }
  }

  return {
    items,
    cartId,
    checkoutUrl,
    total,
    taxTotal,
    isOpen,
    count,
    subtotal,
    hydrate,
    syncRemoteCart,
    open,
    close,
    addItem,
    addShopifyItem,
    replaceFromShopify,
    updateQuantity,
    removeItem,
    clear,
  }
})
