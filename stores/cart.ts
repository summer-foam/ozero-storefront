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
import { readShippingPolicy } from '~~/config/shipping-policy'
import { getShippingQuote, selectShippingOptions as selectShippingOptionsApi } from '~~/services/api/shipping'
import type { ShippingAddress, ShippingOptionSelection, ShippingQuoteResponse } from '~~/types/shipping'
import { cartErrorWarnings } from '~~/utils/cart-market'
import { resolveStorefrontContext } from '~~/config/storefront-markets'
import { buildCartMutationEvents, type CartMutationIntent } from '~~/services/analytics/cart-events'
import { computed, getCurrentInstance, onMounted, onScopeDispose, ref, watch } from 'vue'
import { defineStore } from 'pinia'

const CART_STORAGE_KEY = 'ozero_cart_v1'
const CART_FOCUS_SYNC_TTL_MS = 5 * 60 * 1000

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
  const buyerCountryCode = ref('')
  const costCurrencyCodes = ref<string[]>([])
  const marketSwitchPending = ref(false)
  const marketSyncPending = ref(false)
  const marketChanged = ref(false)
  const invalidationRevision = ref(0)
  const persistedRevision = ref('')
  const warnings = ref<NonNullable<Cart['warnings']>>([])
  const marketReady = computed(() => Boolean(runtime.public.useMock) || (!cartId.value
    || (buyerCountryCode.value === market.countryCode.value && currency.value === 'USD'
      && items.value.every(item => item.currency === 'USD') && costCurrencyCodes.value.every(code => code === 'USD'))))
  const marketBusy = computed(() => marketSwitchPending.value || marketSyncPending.value)
  let syncOperation: { country: string; intent: number; promise: Promise<boolean> } | undefined
  let focusSyncOperation: Promise<void> | undefined
  let lastRemoteSyncAt = 0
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

  function requestContext(country = market.countryCode.value, guarded = false) {
    const context = resolveStorefrontContext({
      country,
      ...(market.shopifyLanguage?.value ? { language: market.shopifyLanguage.value } : {}),
    })
    return {
      country: context.countryCode,
      language: context.shopifyLanguage,
      ...(guarded && buyerCountryCode.value ? { expectedBuyerCountryCode: buyerCountryCode.value } : {}),
    }
  }

  function beginMarketSwitch() { marketSwitchPending.value = true }
  function endMarketSwitch() { marketSwitchPending.value = false }
  function recordFailure(error: unknown) {
    const adjustments = cartErrorWarnings(error)
    if (adjustments.length) warnings.value = adjustments
    syncError.value = true
  }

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

  function hydrate(sync = true) {
    if (hydrated) return
    hydrated = true
    items.value = readPersistedItems()
    cartId.value = readPersistedCartId()
    try { persistedRevision.value = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}').revision ?? '' } catch { /* Storage is optional. */ }
    if (sync && cartId.value && !runtime.public.useMock) void ensureCurrentMarket()
  }

  if (typeof localStorage !== 'undefined') {
    if (getCurrentInstance()) onMounted(hydrate)
    else hydrate()

    watch([items, cartId, persistedRevision], ([value, currentCartId, revision]) => {
      if (!hydrated) return
      const persisted = JSON.stringify({
        items: value,
        ...(currentCartId ? { cartId: currentCartId } : {}),
        ...(revision ? { revision } : {}),
      })
      if (localStorage.getItem(CART_STORAGE_KEY) !== persisted) localStorage.setItem(CART_STORAGE_KEY, persisted)
    }, { deep: true })

    const invalidate = (event: StorageEvent) => {
      if (event.key !== CART_STORAGE_KEY && event.key !== null) return
      generation++
      intentGeneration++
      invalidationRevision.value++
      buyerCountryCode.value = ''
      checkoutUrl.value = ''
      cartId.value = readPersistedCartId()
      items.value = readPersistedItems()
      try { persistedRevision.value = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}').revision ?? '' } catch { persistedRevision.value = '' }
      total.value = null
      taxTotal.value = null
      remoteSubtotal.value = null
      discountCodes.value = []
      discounts.value = []
      discountTotal.value = 0
      shippingDiscountTotal.value = 0
      confirmedItems = null
      // Another tab invalidates our evidence, but no request has failed.
      // Do not automatically write its country back: background tabs with
      // different countries would continuously invalidate one another.
      syncError.value = false
    }
    const onFocus = () => {
      void refreshStaleCartSilently()
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', invalidate)
      window.addEventListener('focus', onFocus)
      onScopeDispose(() => {
        window.removeEventListener('storage', invalidate)
        window.removeEventListener('focus', onFocus)
      })
    }
  }

  watch(() => market.countryCode.value, () => {
    intentGeneration++
    generation++
    invalidationRevision.value++
    buyerCountryCode.value = ''
    checkoutUrl.value = ''
    if (hydrated && !runtime.public.useMock && !checkoutPending.value) void ensureCurrentMarket()
  }, { flush: 'sync' })

  function open() {
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
  }

  function addItem(item: CartItem): Promise<CartAddResult> {
    if (checkoutPending.value || itemActionPending.value || marketBusy.value || (cartId.value && (syncError.value || !marketReady.value))) return Promise.resolve({ success: false })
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
    if (checkoutPending.value || itemActionPending.value || marketBusy.value || syncError.value || !marketReady.value) return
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
      const context = requestContext(undefined, true)
      queueCartWrite(() => updateShopifyCartLine(id, item.id, nextQuantity, undefined, context), { type: 'quantity', variantIds: [item.skuId] })
    }
  }

  function removeItem(skuId: string) {
    if (checkoutPending.value || itemActionPending.value || marketBusy.value || syncError.value || !marketReady.value) return
    const item = items.value.find(i => i.skuId === skuId)
    items.value = items.value.filter(i => i.skuId !== skuId)
    if (!runtime.public.useMock && cartId.value && item?.id.startsWith('gid://')) {
      const id = cartId.value
      const context = requestContext(undefined, true)
      queueCartWrite(() => removeShopifyCartLine(id, item.id, context), { type: 'remove', variantIds: [item.skuId] })
    }
  }

  // These actions keep the original line visible until Shopify confirms the change.
  // Use line IDs: multiple cart lines may reference the same variant.
  function changeLine(lineId: string, replacement?: CartItem): Promise<boolean> {
    if (checkoutPending.value || syncError.value || marketBusy.value || !marketReady.value) return Promise.resolve(false)
    const version = generation
    const id = cartId.value
    const country = market.countryCode.value
    const context = requestContext(country, true)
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
          ? await updateShopifyCartLine(id, lineId, item.quantity, replacement.skuId, context)
          : await removeShopifyCartLine(id, lineId, context)
        if (!current()) { if (generation === version) syncError.value = true; return false }
        if (result.cart?.id !== id) { syncError.value = true; return false }
        replaceFromShopify(result.cart)
        if (!marketReady.value) { syncError.value = true; return false }
        const confirmed = replacement
          ? items.value.some(line => line.skuId === replacement.skuId)
            && !items.value.some(line => line.id === lineId && line.skuId === item.skuId)
            && items.value.filter(line => line.skuId === replacement.skuId).reduce((sum, line) => sum + line.quantity, 0) === expectedQuantity
          : !items.value.some(line => line.id === lineId)
        syncError.value = !confirmed
        if (confirmed) trackMutation(before, { type: replacement ? 'replace' : 'remove', variantIds: [item.skuId, ...(replacement ? [replacement.skuId] : [])] })
        return confirmed
      } catch (error) {
        if (generation === version) recordFailure(error)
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
      if (generation !== version || cartId.value !== id || market.countryCode.value !== country) return
      const before = confirmedItems
      try {
        const result = await work()
        if (generation !== version || cartId.value !== id || market.countryCode.value !== country) return
        if (!result.cart || result.cart.id !== id) { syncError.value = true; return }
        replaceFromShopify(result.cart)
        if (!marketReady.value) { syncError.value = true; return }
        if (mutationIntent && market.countryCode.value === country) trackMutation(before, mutationIntent)
      } catch (error) { if (generation === version) recordFailure(error) }
    })
  }

  async function waitForCartWrites(): Promise<boolean> {
    let observed: Promise<unknown>
    do { observed = addQueue; await observed } while (observed !== addQueue)
    return !syncError.value
  }

  function hasConsistentCartCurrency(candidate: Cart): boolean {
    const code = candidate.currency
    if (!code || !/^[A-Z]{3}$/.test(code)) return false
    if (!candidate.costCurrencyCodes?.length) return false
    if (candidate.costCurrencyCodes.some(item => item !== code)) return false
    if (candidate.items.some(item => item.currency !== code)) return false
    return true
  }

  async function requestShippingEstimate(
    address: ShippingAddress,
    options: { allowDynamic?: boolean } = {},
  ): Promise<ShippingQuoteResponse | null> {
    const dynamicEnabled = options.allowDynamic || readShippingPolicy(runtime.public).mode === 'dynamic'
    if (runtime.public.useMock || !dynamicEnabled
      || checkoutPending.value || itemActionPending.value || updating.value || marketBusy.value
      || syncError.value || !marketReady.value || !cartId.value || !items.value.length) return null
    const id = cartId.value
    const version = generation
    const context = requestContext(undefined, true)
    if (address.countryCode !== context.country) return null
    const snapshot = () => JSON.stringify([items.value, discountCodes.value, discountTotal.value, remoteSubtotal.value])
    const before = snapshot()
    return enqueue(async () => {
      const current = () => generation === version && cartId.value === id && market.countryCode.value === context.country
      if (!current()) return null
      try {
        const result = await getShippingQuote({ cartId: id, ...context, address: { ...address } })
        // A later queued mutation owns the optimistic UI; never replace it with this quote's cart.
        if (!current() || snapshot() !== before || pendingWrites.value > 1) return null
        if (!result.cart && result.estimate.reason === 'disabled') return null
        if (!result.cart || result.cart.id !== id || result.cart.buyerCountryCode !== context.country
          || !hasConsistentCartCurrency(result.cart)) {
          syncError.value = true
          return null
        }
        replaceFromShopify(result.cart)
        syncError.value = !marketReady.value
        return syncError.value ? null : result
      } catch (error) {
        // Quotation is optional. A real context conflict still requires cart reconciliation.
        const failure = error as { status?: number; statusCode?: number; data?: { statusCode?: number } }
        if (current() && [failure.status, failure.statusCode, failure.data?.statusCode].includes(409)) syncError.value = true
        return null
      }
    })
  }

  async function selectShippingOptions(
    selectedDeliveryOptions: ShippingOptionSelection[],
    options: { allowDynamic?: boolean } = {},
  ): Promise<ShippingQuoteResponse | null> {
    const dynamicEnabled = options.allowDynamic || readShippingPolicy(runtime.public).mode === 'dynamic'
    if (runtime.public.useMock || !dynamicEnabled || !selectedDeliveryOptions.length
      || checkoutPending.value || itemActionPending.value || updating.value || marketBusy.value
      || syncError.value || !marketReady.value || !cartId.value || !items.value.length) return null
    const id = cartId.value
    const version = generation
    const context = requestContext(undefined, true)
    const snapshot = () => JSON.stringify([items.value, discountCodes.value, discountTotal.value, remoteSubtotal.value])
    const before = snapshot()
    return enqueue(async () => {
      const current = () => generation === version && cartId.value === id && market.countryCode.value === context.country
      if (!current()) return null
      try {
        const result = await selectShippingOptionsApi({
          cartId: id,
          ...context,
          selectedDeliveryOptions: selectedDeliveryOptions.map(option => ({ ...option })),
        })
        if (!current() || snapshot() !== before || pendingWrites.value > 1) return null
        if (!result.cart && result.estimate.reason === 'disabled') return null
        if (!result.cart || result.cart.id !== id || result.cart.buyerCountryCode !== context.country
          || !hasConsistentCartCurrency(result.cart)) {
          syncError.value = true
          return null
        }
        replaceFromShopify(result.cart)
        syncError.value = !marketReady.value
        return syncError.value ? null : result
      } catch (error) {
        const failure = error as { status?: number; statusCode?: number; data?: { statusCode?: number } }
        if (current() && [failure.status, failure.statusCode, failure.data?.statusCode].includes(409)) syncError.value = true
        return null
      }
    })
  }

  function clear() {
    generation++
    intentGeneration++
    invalidationRevision.value++
    persistedRevision.value = crypto.randomUUID()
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
    buyerCountryCode.value = ''
    costCurrencyCodes.value = []
    warnings.value = []
    marketChanged.value = false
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
    buyerCountryCode.value = cart.buyerCountryCode ?? ''
    costCurrencyCodes.value = cart.costCurrencyCodes ?? []
    warnings.value = cart.warnings ?? []
    discountCodes.value = cart.items.length ? cart.discountCodes ?? [] : []
    discounts.value = cart.items.length ? cart.discounts ?? [] : []
    discountTotal.value = cart.items.length ? cart.discountTotal ?? 0 : 0
    shippingDiscountTotal.value = cart.items.length ? cart.shippingDiscountTotal ?? 0 : 0
    items.value = cart.items
    confirmedItems = cart.items.map(item => ({ ...item }))
    lastRemoteSyncAt = Date.now()
    // Country-only changes can leave item JSON identical. Notify other tabs.
    persistedRevision.value = crypto.randomUUID()
  }

  function refreshStaleCartSilently(): Promise<void> {
    if (!cartId.value || runtime.public.useMock || checkoutPending.value || marketBusy.value || updating.value
      || (lastRemoteSyncAt > 0 && Date.now() - lastRemoteSyncAt < CART_FOCUS_SYNC_TTL_MS)) return Promise.resolve()
    if (focusSyncOperation) return focusSyncOperation

    const id = cartId.value
    const country = market.countryCode.value
    const version = generation
    const revision = persistedRevision.value
    const localSnapshot = JSON.stringify([items.value, discountCodes.value, total.value])
    const context = requestContext(country)
    focusSyncOperation = (async () => {
      try {
        const result = await getShopifyCart(id, context)
        const unchanged = cartId.value === id && generation === version && market.countryCode.value === country
          && persistedRevision.value === revision && !checkoutPending.value && !marketBusy.value && !updating.value
          && JSON.stringify([items.value, discountCodes.value, total.value]) === localSnapshot
        if (!unchanged) return
        if (result.cart === null) { clear(); return }
        if (result.cart.id !== id || result.cart.buyerCountryCode !== country || result.cart.currency !== 'USD'
          || result.cart.items.some(item => item.currency !== 'USD')
          || (result.cart.costCurrencyCodes ?? []).some(code => code !== 'USD')) return
        replaceFromShopify(result.cart)
        syncError.value = false
      } catch { /* Focus refresh is optional; keep the confirmed cart usable. */ }
    })().finally(() => { focusSyncOperation = undefined })
    return focusSyncOperation
  }

  function syncRemoteCart(id: string): Promise<boolean> {
    const version = generation
    const context = requestContext()
    return enqueue(async () => {
      if (cartId.value !== id || generation !== version) return false
      try {
        const result = await getShopifyCart(id, context)
        if (cartId.value !== id || generation !== version) return false
        if (result.cart?.id === id) replaceFromShopify(result.cart)
        else if (!result.cart) clear()
        else { syncError.value = true; return false }
        syncError.value = !marketReady.value
        return !syncError.value
      } catch (error) {
        if (generation === version) recordFailure(error)
        return false
      }
    })
  }

  function addShopifyItem(item: CartItem): Promise<CartAddResult> {
    if (checkoutPending.value || itemActionPending.value || marketBusy.value || (cartId.value && (syncError.value || !marketReady.value))) return Promise.resolve({ success: false })
    hydrate()
    // Capture Nuxt context and input before the queued async work starts.
    const country = market.countryCode.value
    const context = requestContext(country, true)
    const line = { variantId: item.skuId, quantity: item.quantity }
    const key = JSON.stringify([line.variantId, line.quantity, country])
    const pending = pendingAdds.get(key)
    if (pending) return pending

    const intent = intentGeneration
    const operation = enqueue(async (): Promise<CartAddResult> => {
      if (intent !== intentGeneration || market.countryCode.value !== country) return { success: false }
      // Earlier queued additions may create the first cart. Only an explicit
      // clear/new identity invalidates a request against an existing cart.
      const id = cartId.value
      const activeVersion = generation
      const before = id ? confirmedItems : []
      try {
        const result = cartId.value
          ? await addShopifyCartLine(cartId.value, line, context)
          : await createShopifyCart(line, country, context)
        if (generation !== activeVersion || cartId.value !== id || market.countryCode.value !== country) return { success: false }
        if (!result.cart?.id) { syncError.value = true; return { success: false } }
        replaceFromShopify(result.cart)
        if (!marketReady.value) { syncError.value = true; return { success: false } }
        syncError.value = false
        if (market.countryCode.value === country && (!id || result.cart.id === id)) trackMutation(before, { type: 'add', variantIds: [line.variantId] })
        open()
        return { success: true }
      } catch (error) {
        if (generation === activeVersion) recordFailure(error)
        return { success: false }
      }
    }).finally(() => pendingAdds.delete(key))
    pendingAdds.set(key, operation)
    return operation
  }

  function ensureCurrentMarket(countryCode = market.countryCode.value, forCheckout = false): Promise<boolean> {
    if (checkoutPending.value && !forCheckout) return Promise.resolve(false)
    if (syncOperation?.country === countryCode && syncOperation.intent === intentGeneration) return syncOperation.promise
    hydrate(false)
    if (runtime.public.useMock) return Promise.resolve(true)
    const intent = intentGeneration
    const context = requestContext(countryCode)
    marketSyncPending.value = true
    const operation = enqueue(async () => {
      if (intent !== intentGeneration || market.countryCode.value !== countryCode) return false
      // A new cart receives the current country when its first line is created.
      if (!cartId.value) { syncError.value = false; return true }
      const id = cartId.value
      const version = generation
      try {
        const before = JSON.stringify([items.value.map(item => [item.skuId, item.quantity, item.price]), total.value, discountCodes.value])
        const result = await updateShopifyCartBuyerIdentity(id, { countryCode }, context)
        if (version !== generation || id !== cartId.value) return false
        if (market.countryCode.value !== countryCode) { syncError.value = true; return false }
        if (!result.cart?.id || result.cart.id !== id) throw new Error('Cart unavailable')
        replaceFromShopify(result.cart)
        marketChanged.value = before !== JSON.stringify([items.value.map(item => [item.skuId, item.quantity, item.price]), total.value, discountCodes.value])
        syncError.value = !marketReady.value
        return !syncError.value
      } catch (error) {
        if (generation !== version || cartId.value !== id) return false
        // An expired cart must not leave the storefront permanently locked.
        // Only an authoritative null read permits clearing it; outages do not.
        try {
          const latest = await getShopifyCart(id, context)
          if (generation !== version || cartId.value !== id) return false
          if (latest.cart === null) { clear(); marketChanged.value = true; return true }
        } catch { /* Preserve the existing cart on ambiguous upstream failure. */ }
        recordFailure(error)
        return false
      }
    }).finally(() => {
      if (syncOperation?.promise === operation) { syncOperation = undefined; marketSyncPending.value = false }
    })
    syncOperation = { country: countryCode, intent, promise: operation }
    return operation
  }

  function updateDiscountCode(code: string, remove = false): Promise<boolean> {
    if (checkoutPending.value || itemActionPending.value || marketBusy.value || !code.trim()) return Promise.resolve(false)
    hydrate()
    const countryCode = market.countryCode.value
    const context = requestContext(countryCode, true)
    const version = generation
    return enqueue(async () => {
      if (version !== generation || !cartId.value || !items.value.length) return false
      const id = cartId.value
      const current = () => version === generation && cartId.value === id && market.countryCode.value === countryCode
      try {
        if (!current()) { syncError.value = true; return false }
        const prepared = await updateShopifyCartBuyerIdentity(id, { countryCode }, context)
        if (!current() || prepared.cart?.id !== id) { if (generation === version) syncError.value = true; return false }
        replaceFromShopify(prepared.cart)
        const normalized = code.trim().toUpperCase()
        const codes = discountCodes.value.map(entry => entry.code).filter(existing => existing.toUpperCase() !== normalized)
        if (!remove) codes.push(code.trim())
        const result = await updateShopifyCartDiscounts(id, codes, context)
        if (!current() || result.cart?.id !== id) { if (generation === version) syncError.value = true; return false }
        replaceFromShopify(result.cart)
        // A valid returned cart also reconciles an earlier ambiguous failure.
        syncError.value = !marketReady.value
        return !syncError.value
      } catch (error) {
        if (generation === version) recordFailure(error)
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
    buyerCountryCode,
    marketBusy,
    marketReady,
    marketChanged,
    invalidationRevision,
    warnings,
    beginMarketSwitch,
    endMarketSwitch,
    updateDiscountCode,
    isOpen,
    checkoutPending,
    itemActionPending,
    waitForCartWrites,
    requestShippingEstimate,
    selectShippingOptions,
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
