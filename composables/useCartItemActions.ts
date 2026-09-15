import type { CartItem } from '~~/types/cart'
import type { ProductDetail } from '~~/types/product'
import { isShopifyProductId } from '~~/utils/wishlist'

export function useCartItemActions() {
  const cart = useCartStore()
  const wishlist = useWishlist()
  const { fetchById } = useProductDetail()
  const market = useStorefrontMarket()
  const { t } = useI18n()
  const notify = useNotify()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const saveError = ref('')
  const editError = ref('')
  const editingItem = ref<CartItem | null>(null)
  const product = ref<ProductDetail | null>(null)
  const loading = ref(false)
  let loadGeneration = 0
  const busy = computed(() => cart.itemActionPending)
  const blocked = computed(() => busy.value || cart.checkoutPending || cart.updating || cart.marketBusy || cart.syncError || !cart.marketReady)
  const context = () => `${market.countryCode.value}/${market.language.value}`
  let editorContext = ''

  async function saveForLater(lineId: string): Promise<boolean> {
    if (blocked.value || useMock) return false
    const item = cart.items.find(line => line.id === lineId)
    if (!item || !isShopifyProductId(item.productId)) return false
    const cartId = cart.cartId
    cart.itemActionPending = true
    saveError.value = ''
    try {
      await wishlist.store.initialize()
      if (!await wishlist.store.setSaved(item.productId, true)) {
        saveError.value = wishlist.store.error ? `commerce.wishlist.${wishlist.store.error}` : 'commerce.wishlist.updateError'
        return false
      }
      if (cart.cartId !== cartId || !cart.items.some(line => line.id === lineId && line.skuId === item.skuId)
        || !await cart.removeLine(lineId)) {
        saveError.value = 'commerce.cart.actions.savedRemoveFailed'
        return false
      }
      notify.success(t('commerce.cart.actions.saved'))
      return true
    } catch {
      saveError.value = 'commerce.wishlist.updateError'
      return false
    } finally { cart.itemActionPending = false }
  }

  async function loadOptions() {
    const item = editingItem.value
    if (!item) return
    const generation = ++loadGeneration
    const currentContext = context()
    editorContext = currentContext
    loading.value = true
    editError.value = ''
    product.value = null
    try {
      const result = await fetchById(item.productId)
      if (generation !== loadGeneration || currentContext !== context()) return
      if (!result || result.id !== item.productId || !result.variants.length) {
        editError.value = 'commerce.cart.actions.optionsUnavailable'
        return
      }
      product.value = result
    } catch {
      if (generation === loadGeneration) editError.value = 'commerce.cart.actions.loadFailed'
    } finally { if (generation === loadGeneration) loading.value = false }
  }

  async function openEditor(lineId: string) {
    if (blocked.value) return
    const item = cart.items.find(line => line.id === lineId)
    if (!item) return
    editingItem.value = { ...item }
    await loadOptions()
  }

  function closeEditor() {
    if (busy.value) return
    loadGeneration++
    editingItem.value = null
    product.value = null
    loading.value = false
    editError.value = ''
  }

  async function retryEditor() {
    if (busy.value || cart.checkoutPending || cart.updating) return
    if ((cart.syncError || !cart.marketReady) && cart.cartId) {
      if (!await cart.ensureCurrentMarket()) return
    }
    const item = cart.items.find(line => line.id === editingItem.value?.id)
    if (!item) { closeEditor(); return }
    editingItem.value = { ...item }
    await loadOptions()
  }

  async function confirmVariant(skuId: string): Promise<boolean> {
    if (blocked.value || loading.value) return false
    const original = editingItem.value
    const detail = product.value
    const variant = detail?.variants.find(variant => variant.skuId === skuId)
    const item = cart.items.find(line => line.id === original?.id)
    if (!item || item.skuId !== original?.skuId || detail?.id !== item.productId || editorContext !== context()) {
      editError.value = 'commerce.cart.actions.itemChanged'
      return false
    }
    if (!variant?.available || (variant.maxQuantity != null && variant.maxQuantity < item.quantity)) {
      editError.value = 'commerce.cart.actions.optionsUnavailable'
      return false
    }
    const color = detail.colors.find(color => color.id === variant.colorId)
    const size = detail.sizes.find(size => size.id === variant.sizeId)
    const replacement: CartItem = {
      id: item.id, productId: item.productId, skuId: variant.skuId,
      title: detail.title, quantity: item.quantity, price: variant.price,
      image: color?.image || detail.image, currency: detail.currency,
      variant: variant.title || [color?.name, size?.label].filter(Boolean).join(' / '),
      color: color?.name, size: size?.label, originalPrice: variant.originalPrice, maxQuantity: variant.maxQuantity,
    }
    cart.itemActionPending = true
    editError.value = ''
    const cartId = cart.cartId
    const expectedQuantity = item.quantity + cart.items.filter(line => line.id !== item.id && line.skuId === skuId).reduce((sum, line) => sum + line.quantity, 0)
    let success = false
    try {
      success = await cart.updateVariant(item.id, replacement)
      if (!success) {
        const quantityAdjusted = cart.cartId === cartId
          && !cart.items.some(line => line.id === item.id && line.skuId === item.skuId)
          && cart.items.filter(line => line.skuId === skuId).reduce((sum, line) => sum + line.quantity, 0) !== expectedQuantity
        editError.value = quantityAdjusted ? 'commerce.cart.actions.quantityAdjusted' : 'commerce.cart.actions.updateFailed'
      }
    } catch { editError.value = 'commerce.cart.actions.updateFailed' }
    finally { cart.itemActionPending = false }
    if (success) {
      closeEditor()
      notify.success(t('commerce.cart.actions.updated'))
    }
    return success
  }

  watch(() => [market.countryCode.value, market.language.value], () => {
    loadGeneration++
    if (!busy.value) closeEditor()
  })
  onScopeDispose(() => { loadGeneration++ })
  return { wishlist, busy, blocked, saveError, editError, editingItem, product, loading, saveForLater, openEditor, closeEditor, retryEditor, confirmVariant }
}
