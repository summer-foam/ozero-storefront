// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCartStore } from '~~/stores/cart'
import { useWishlistStore } from '~~/stores/wishlist'
import { useCartItemActions } from '~~/composables/useCartItemActions'
import type { ProductDetail } from '~~/types/product'

const { api, fetchProduct, runtime, notify } = vi.hoisted(() => ({
  api: { getShopifyCustomerSession: vi.fn(), getShopifyWishlist: vi.fn(), changeShopifyWishlist: vi.fn() },
  fetchProduct: vi.fn(), runtime: { public: { useMock: false, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
  notify: { success: vi.fn() },
}))
vi.mock('~~/services/api/wishlist', () => api)
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useProductDetail', () => () => ({ fetchById: fetchProduct }))
mockNuxtImport('useNotify', () => () => notify)
mockNuxtImport('useI18n', () => () => ({ t: (key: string) => key }))

const item = { id: 'gid://shopify/CartLine/1', productId: 'gid://shopify/Product/1', skuId: 'gid://shopify/ProductVariant/1', title: 'Gloves', quantity: 3, price: 10, image: '', variant: 'Black / M', currency: 'USD' }
const product: ProductDetail = {
  id: item.productId, slug: 'gloves', title: 'Gloves', image: '', images: [], price: 10, currency: 'USD', available: true,
  description: '', subtitle: '', colors: [{ id: 'Black', name: 'Black' }], sizes: [{ id: 'M', label: 'M' }, { id: 'L', label: 'L' }],
  variants: [{ skuId: item.skuId, colorId: 'Black', sizeId: 'M', price: 10, available: true }, { skuId: 'gid://shopify/ProductVariant/2', colorId: 'Black', sizeId: 'L', price: 15, available: true }],
  features: [], specGroups: [], videos: [],
}
function setup() {
  const cart = useCartStore()
  cart.replaceFromShopify({ id: 'gid://shopify/Cart/1', buyerCountryCode: 'US', currency: 'USD', items: [{ ...item }] })
  const wishlist = useWishlistStore()
  return { cart, wishlist, actions: useCartItemActions() }
}
beforeEach(() => {
  localStorage.clear(); setActivePinia(createPinia()); vi.resetAllMocks()
  api.getShopifyCustomerSession.mockResolvedValue({ user: null })
  fetchProduct.mockResolvedValue(product)
})
describe('cart item actions', () => {
  it('requires a fresh cart before editing or moving an unverified line to the wishlist', async () => {
    const { cart, actions } = setup()
    cart.buyerCountryCode = ''
    expect(cart.syncError).toBe(false)
    await actions.openEditor(item.id)
    expect(actions.editingItem.value).toBeNull()
    expect(await actions.saveForLater(item.id)).toBe(false)
    expect(api.getShopifyCustomerSession).not.toHaveBeenCalled()
  })
  it('persists a guest save before removing the selected line', async () => {
    const { cart, wishlist, actions } = setup()
    const remove = vi.spyOn(cart, 'removeLine').mockImplementation(async () => {
      expect(wishlist.savedIds).toContain(item.productId)
      cart.items = []
      return true
    })
    expect(await actions.saveForLater(item.id)).toBe(true)
    expect(remove).toHaveBeenCalledWith(item.id)
    expect(JSON.parse(localStorage.getItem('ozero_guest_wishlist_v1')!)).toEqual([item.productId])
    expect(cart.itemActionPending).toBe(false)
  })
  it('keeps the cart item on a failed account save', async () => {
    api.getShopifyCustomerSession.mockResolvedValue({ user: { id: 'customer' } })
    api.getShopifyWishlist.mockResolvedValue({ productIds: [] })
    api.changeShopifyWishlist.mockRejectedValue(new Error('offline'))
    const { cart, actions } = setup()
    const remove = vi.spyOn(cart, 'removeLine')
    expect(await actions.saveForLater(item.id)).toBe(false)
    expect(remove).not.toHaveBeenCalled()
    expect(cart.items).toHaveLength(1)
    expect(actions.saveError.value).toBeTruthy()
  })
  it('keeps the confirmed save if cart removal fails and prevents duplicate clicks', async () => {
    const { cart, wishlist, actions } = setup()
    let finish!: (ok: boolean) => void
    const remove = vi.spyOn(cart, 'removeLine').mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const pending = actions.saveForLater(item.id)
    await vi.waitFor(() => expect(remove).toHaveBeenCalledTimes(1))
    expect(await actions.saveForLater(item.id)).toBe(false)
    finish(false)
    expect(await pending).toBe(false)
    expect(wishlist.savedIds).toContain(item.productId)
    expect(cart.items).toHaveLength(1)
    expect(actions.saveError.value).toBe('commerce.cart.actions.savedRemoveFailed')
  })
  it('loads the matching product and replaces the chosen variant preserving quantity', async () => {
    const { cart, actions } = setup()
    await actions.openEditor(item.id)
    expect(actions.editingItem.value?.skuId).toBe(item.skuId)
    expect(fetchProduct).toHaveBeenCalledWith(item.productId)
    const update = vi.spyOn(cart, 'updateVariant').mockResolvedValue(true)
    expect(await actions.confirmVariant(product.variants[1]!.skuId)).toBe(true)
    expect(update).toHaveBeenCalledWith(item.id, expect.objectContaining({ skuId: product.variants[1]!.skuId, quantity: 3, price: 15, variant: 'Black / L' }))
    expect(actions.editingItem.value).toBeNull()
  })
  it('rejects unavailable variants and retains the editor on update failure', async () => {
    const { cart, actions } = setup()
    await actions.openEditor(item.id)
    const update = vi.spyOn(cart, 'updateVariant').mockResolvedValue(false)
    expect(await actions.confirmVariant('unknown')).toBe(false)
    expect(update).not.toHaveBeenCalled()
    expect(await actions.confirmVariant(product.variants[1]!.skuId)).toBe(false)
    expect(actions.editingItem.value?.id).toBe(item.id)
    expect(actions.editError.value).toBeTruthy()
  })
  it('does not open an editor or save during checkout', async () => {
    const { cart, actions } = setup()
    cart.checkoutPending = true
    await actions.openEditor(item.id)
    expect(await actions.saveForLater(item.id)).toBe(false)
    expect(fetchProduct).not.toHaveBeenCalled()
    expect(api.getShopifyCustomerSession).not.toHaveBeenCalled()
  })

  it('ignores a late option response after the editor is closed', async () => {
    const { actions } = setup()
    let finish!: (value: ProductDetail) => void
    fetchProduct.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    const pending = actions.openEditor(item.id)
    actions.closeEditor()
    finish(product)
    await pending
    expect(actions.product.value).toBeNull()
    expect(actions.editingItem.value).toBeNull()
    expect(actions.loading.value).toBe(false)
  })

  it('explicitly reports stock-driven quantity adjustments instead of a success toast', async () => {
    const { cart, actions } = setup()
    await actions.openEditor(item.id)
    vi.spyOn(cart, 'updateVariant').mockImplementationOnce(async (_id, replacement) => {
      cart.items = [{ ...replacement, quantity: 1 }]
      return false
    })
    expect(await actions.confirmVariant(product.variants[1]!.skuId)).toBe(false)
    expect(actions.editError.value).toBe('commerce.cart.actions.quantityAdjusted')
    expect(notify.success).not.toHaveBeenCalled()
  })

  it('does not remove an item from a replacement cart after saving', async () => {
    const { cart, wishlist, actions } = setup()
    vi.spyOn(wishlist, 'setSaved').mockImplementationOnce(async () => {
      cart.replaceFromShopify({ id: 'gid://shopify/Cart/2', items: [{ ...item }] })
      return true
    })
    const remove = vi.spyOn(cart, 'removeLine')
    expect(await actions.saveForLater(item.id)).toBe(false)
    expect(remove).not.toHaveBeenCalled()
    expect(cart.items).toHaveLength(1)
  })
})
