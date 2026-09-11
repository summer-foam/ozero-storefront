import type { Cart, CartDiscount, CartDiscountCode, CartItem } from '~~/types/cart'
import {
  addShopifyCartLine,
  createShopifyCart,
  getShopifyCart,
  removeShopifyCartLine,
  updateShopifyCartLine,
  updateShopifyCartBuyerIdentity,
  updateShopifyCartDiscounts,
} from '~~/services/api/shopify-cart'
import { clampCartQuantity } from '~~/utils/cart'
import { buildCartMutationEvents, type CartMutationIntent } from '~~/services/analytics/cart-events'
import { computed, getCurrentInstance, onMounted, ref, watch } from 'vue'
import { defineStore } from 'pinia'

const CART_STORAGE_KEY = 'ozero_cart_v1'

export interface CartAddResult {
  success: boolean
}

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
  const runtime = useRuntimeConfig()
  const market = useStorefrontMarket()
  const analytics = useAnalytics()
  const items = ref<CartItem[]>([])
  const cartId = ref<string | null>(null)
  const checkoutUrl = ref('')
  const total = ref<number | null>(null)
  const taxTotal = ref<number | null>(null)
  const remoteSubtotal = ref<number | null>(null)
  const currency = ref('')
  const discountCodes = ref<CartDiscountCode[]>([])
  const discounts = ref<CartDiscount[]>([])
  const discountTotal = ref(0)
  const shippingDiscountTotal = ref(0)
  const pendingWrites = ref(0)
  const syncError = ref(false)
  const isOpen = ref(false)
  const checkoutPending = ref(false)
  const itemActionPending = ref(false)
  let generation = 0
  let intentGeneration = 0
  let hydrated = false
  // Detached from optimistic UI edits; only authoritative responses advance it.
  let confirmedItems: CartItem[] | null = null
  // Private to this store instance: never share requests across SSR users.
  let addQueue: Promise<unknown> = Promise.resolve()
  const pendingAdds = new Map<string, Promise<CartAddResult>>()

  const count = computed(() => items.value.reduce((total, item) => total + item.quantity, 0))
  const subtotal = computed(() => remoteSubtotal.value ?? items.value.reduce((total, item) => total + item.price * item.quantity, 0))
  const updating = computed(() => pendingWrites.value > 0)

  function trackMutation(before: readonly CartItem[] | null, intent: CartMutationIntent) {
    if (!before || !confirmedItems) return
    try {
      for (const event of buildCartMutationEvents({ before, after: confirmedItems, intent })) {
        analytics.track(event.name, event.payload)
      }
    } catch { /* Analytics must never alter a confirmed cart operation. */ }
  }

  function enqueue<T>(work: () => Promise<T>): Promise<T> {
    pendingWrites.value++
    const operation = addQueue.then(work).finally(() => { pendingWrites.value-- })
    // A failed operation must not poison subsequent reconciliation work.
    addQueue = operation.catch(() => { syncError.value = true })
    return operation
  }

  function hydrate() {
    if (hydrated) return
    hydrated = true
    items.value = readPersistedItems()
    cartId.value = readPersistedCartId()
    if (cartId.value && !runtime.public.useMock) void syncRemoteCart(cartId.value)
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

  function addItem(item: CartItem): Promise<CartAddResult> {
    if (checkoutPending.value || itemActionPending.value) return Promise.resolve({ success: false })
    if (!runtime.public.useMock && item.skuId.startsWith('gid://')) {
      return addShopifyItem(item)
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
    return Promise.resolve({ success: true })
  }

  function updateQuantity(skuId: string, quantity: number) {
    if (checkoutPending.value || itemActionPending.value) return
    const item = items.value.find(i => i.skuId === skuId)
    if (!item) return

    const nextQuantity = clampCartQuantity(quantity, item.maxQuantity)
    if (nextQuantity <= 0) {
      removeItem(skuId)
      return
    }

    item.quantity = nextQuantity
    if (!runtime.public.useMock && cartId.value && item.id.startsWith('gid://')) {
      const id = cartId.value
      queueCartWrite(() => updateShopifyCartLine(id, item.id, nextQuantity), { type: 'quantity', variantIds: [item.skuId] })
    }
  }

  function removeItem(skuId: string) {
    if (checkoutPending.value || itemActionPending.value) return
    const item = items.value.find(i => i.skuId === skuId)
    items.value = items.value.filter(i => i.skuId !== skuId)
    if (!runtime.public.useMock && cartId.value && item?.id.startsWith('gid://')) {
      const id = cartId.value
      queueCartWrite(() => removeShopifyCartLine(id, item.id), { type: 'remove', variantIds: [item.skuId] })
    }
  }

  // These actions keep the original line visible until Shopify confirms the change.
  // Use line IDs: multiple cart lines may reference the same variant.
  function changeLine(lineId: string, replacement?: CartItem): Promise<boolean> {
    if (checkoutPending.value || syncError.value) return Promise.resolve(false)
    const version = generation
    const id = cartId.value
    const country = market.countryCode.value
    return enqueue(async () => {
      const current = () => generation === version && cartId.value === id && market.countryCode.value === country
      if (!current() || syncError.value) return false
      const item = items.value.find(line => line.id === lineId)
      if (!item || (replacement && replacement.productId !== item.productId)) return false
      if (replacement?.skuId === item.skuId) return true
      const expectedQuantity = replacement
        ? item.quantity + items.value.filter(line => line.id !== lineId && line.skuId === replacement.skuId).reduce((sum, line) => sum + line.quantity, 0)
        : 0
      if (runtime.public.useMock) {
        const remaining = items.value.filter(line => line.id !== lineId)
        if (replacement) {
          const existing = remaining.find(line => line.skuId === replacement.skuId)
          const quantity = (existing?.quantity ?? 0) + item.quantity
          if (replacement.maxQuantity != null && quantity > replacement.maxQuantity) return false
          if (existing) existing.quantity = quantity
          else remaining.push({ ...replacement, id: item.id, quantity: item.quantity })
        }
        items.value = remaining
        return true
      }
      if (!id || !lineId.startsWith('gid://shopify/CartLine/')) return false
      const before = confirmedItems
      try {
        const result = replacement
          ? await updateShopifyCartLine(id, lineId, item.quantity, replacement.skuId)
          : await removeShopifyCartLine(id, lineId)
        if (!current()) { if (generation === version) syncError.value = true; return false }
        if (result.cart?.id !== id) { syncError.value = true; return false }
        replaceFromShopify(result.cart)
        const confirmed = replacement
          ? items.value.some(line => line.skuId === replacement.skuId)
            && !items.value.some(line => line.id === lineId && line.skuId === item.skuId)
            && items.value.filter(line => line.skuId === replacement.skuId).reduce((sum, line) => sum + line.quantity, 0) === expectedQuantity
          : !items.value.some(line => line.id === lineId)
        syncError.value = !confirmed
        if (confirmed) trackMutation(before, { type: replacement ? 'replace' : 'remove', variantIds: [item.skuId, ...(replacement ? [replacement.skuId] : [])] })
        return confirmed
      } catch {
        if (generation === version) syncError.value = true
        return false
      }
    })
  }

  const updateVariant = (lineId: string, replacement: CartItem) => changeLine(lineId, replacement)
  const removeLine = (lineId: string) => changeLine(lineId)

  function queueCartWrite(work: () => Promise<{ cart: Cart | null }>, mutationIntent?: CartMutationIntent) {
    const id = cartId.value
    const version = generation
    const country = market.countryCode.value
    void enqueue(async () => {
      if (generation !== version || cartId.value !== id) return
      const before = confirmedItems
      try {
        const result = await work()
        if (generation !== version || cartId.value !== id) return
        if (!result.cart || result.cart.id !== id) { syncError.value = true; return }
        replaceFromShopify(result.cart)
        if (mutationIntent && market.countryCode.value === country) trackMutation(before, mutationIntent)
      } catch { if (generation === version) syncError.value = true }
    })
  }

  async function waitForCartWrites(): Promise<boolean> {
    let observed: Promise<unknown>
    do { observed = addQueue; await observed } while (observed !== addQueue)
    return !syncError.value
  }

  function clear() {
    generation++
    intentGeneration++
    items.value = []
    confirmedItems = []
    cartId.value = null
    checkoutUrl.value = ''
    total.value = null
    taxTotal.value = null
    remoteSubtotal.value = null
    currency.value = ''
    discountCodes.value = []
    discounts.value = []
    discountTotal.value = 0
    shippingDiscountTotal.value = 0
    syncError.value = false
  }

  function replaceFromShopify(cart: Cart) {
    if (cart.id && cartId.value && cart.id !== cartId.value) intentGeneration++
    if (cart.id && cart.id !== cartId.value) generation++
    cartId.value = cart.id ?? cartId.value
    checkoutUrl.value = cart.checkoutUrl ?? ''
    total.value = cart.total ?? null
    taxTotal.value = cart.taxTotal ?? null
    remoteSubtotal.value = cart.itemsSubtotal ?? null
    currency.value = cart.currency ?? cart.items[0]?.currency ?? ''
    discountCodes.value = cart.items.length ? cart.discountCodes ?? [] : []
    discounts.value = cart.items.length ? cart.discounts ?? [] : []
    discountTotal.value = cart.items.length ? cart.discountTotal ?? 0 : 0
    shippingDiscountTotal.value = cart.items.length ? cart.shippingDiscountTotal ?? 0 : 0
    items.value = cart.items
    confirmedItems = cart.items.map(item => ({ ...item }))
  }

  function syncRemoteCart(id: string): Promise<boolean> {
    const version = generation
    return enqueue(async () => {
      if (cartId.value !== id || generation !== version) return false
      try {
        const result = await getShopifyCart(id)
        if (cartId.value !== id || generation !== version) return false
        if (result.cart?.id === id) replaceFromShopify(result.cart)
        else if (!result.cart) clear()
        else { syncError.value = true; return false }
        syncError.value = false
        return true
      } catch {
        if (generation === version) syncError.value = true
        return false
      }
    })
  }

  function addShopifyItem(item: CartItem): Promise<CartAddResult> {
    if (checkoutPending.value || itemActionPending.value) return Promise.resolve({ success: false })
    hydrate()
    // Capture Nuxt context and input before the queued async work starts.
    const country = market.countryCode.value
    const line = { variantId: item.skuId, quantity: item.quantity }
    const key = JSON.stringify([line.variantId, line.quantity, country])
    const pending = pendingAdds.get(key)
    if (pending) return pending

    const intent = intentGeneration
    const operation = enqueue(async (): Promise<CartAddResult> => {
      if (intent !== intentGeneration) return { success: false }
      // Earlier queued additions may create the first cart. Only an explicit
      // clear/new identity invalidates a request against an existing cart.
      const id = cartId.value
      const activeVersion = generation
      const before = id ? confirmedItems : []
      try {
        const result = cartId.value
          ? await addShopifyCartLine(cartId.value, line)
          : await createShopifyCart(line, country)
        if (generation !== activeVersion || cartId.value !== id) return { success: false }
        if (!result.cart?.id) { syncError.value = true; return { success: false } }
        replaceFromShopify(result.cart)
        if (market.countryCode.value === country && (!id || result.cart.id === id)) trackMutation(before, { type: 'add', variantIds: [line.variantId] })
        open()
        return { success: true }
      } catch {
        if (generation === activeVersion) syncError.value = true
        return { success: false }
      }
    }).finally(() => pendingAdds.delete(key))
    pendingAdds.set(key, operation)
    return operation
  }

  function ensureCurrentMarket(countryCode = market.countryCode.value, forCheckout = false): Promise<boolean> {
    if (checkoutPending.value && !forCheckout) return Promise.resolve(false)
    hydrate()
    if (runtime.public.useMock) return Promise.resolve(true)
    const intent = intentGeneration
    const operation = enqueue(async () => {
      if (intent !== intentGeneration || market.countryCode.value !== countryCode) return false
      // A new cart receives the current country when its first line is created.
      if (!cartId.value) return true
      const id = cartId.value
      const version = generation
      try {
        const result = await updateShopifyCartBuyerIdentity(id, { countryCode })
        if (version !== generation || id !== cartId.value) return false
        if (market.countryCode.value !== countryCode) { syncError.value = true; return false }
        if (!result.cart?.id || result.cart.id !== id) { syncError.value = true; return false }
        replaceFromShopify(result.cart)
        return true
      } catch { if (generation === version) syncError.value = true; return false }
    })
    return operation
  }

  function updateDiscountCode(code: string, remove = false): Promise<boolean> {
    if (checkoutPending.value || itemActionPending.value || !code.trim()) return Promise.resolve(false)
    hydrate()
    const countryCode = market.countryCode.value
    const version = generation
    return enqueue(async () => {
      if (version !== generation || !cartId.value || !items.value.length) return false
      const id = cartId.value
      const current = () => version === generation && cartId.value === id && market.countryCode.value === countryCode
      try {
        if (!current()) { syncError.value = true; return false }
        const prepared = await updateShopifyCartBuyerIdentity(id, { countryCode })
        if (!current() || prepared.cart?.id !== id) { if (generation === version) syncError.value = true; return false }
        replaceFromShopify(prepared.cart)
        const normalized = code.trim().toUpperCase()
        const codes = discountCodes.value.map(entry => entry.code).filter(existing => existing.toUpperCase() !== normalized)
        if (!remove) codes.push(code.trim())
        const result = await updateShopifyCartDiscounts(id, codes)
        if (!current() || result.cart?.id !== id) { if (generation === version) syncError.value = true; return false }
        replaceFromShopify(result.cart)
        // A valid returned cart also reconciles an earlier ambiguous failure.
        syncError.value = false
        return true
      } catch {
        if (generation === version) syncError.value = true
        return false
      }
    })
  }

  return {
    items,
    cartId,
    checkoutUrl,
    total,
    taxTotal,
    currency,
    discountCodes,
    discounts,
    discountTotal,
    shippingDiscountTotal,
    updating,
    syncError,
    updateDiscountCode,
    isOpen,
    checkoutPending,
    itemActionPending,
    waitForCartWrites,
    count,
    subtotal,
    hydrate,
    syncRemoteCart,
    open,
    close,
    addItem,
    addShopifyItem,
    ensureCurrentMarket,
    replaceFromShopify,
    updateQuantity,
    removeItem,
    removeLine,
    updateVariant,
    clear,
  }
})
