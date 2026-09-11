// @vitest-environment nuxt
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useWishlistStore } from '~~/stores/wishlist'
import { GUEST_WISHLIST_KEY } from '~~/utils/wishlist'

const api = vi.hoisted(() => ({ getShopifyCustomerSession: vi.fn(), getShopifyWishlist: vi.fn(), changeShopifyWishlist: vi.fn() }))
vi.mock('~~/services/api/wishlist', () => api)
const p = (id: number) => `gid://shopify/Product/${id}`
describe('guest and customer wishlist lifecycle', () => {
  it('returns confirmed success for idempotent saves and failure for rejected saves', async () => {
    api.getShopifyCustomerSession.mockResolvedValue({ user: null })
    const store = useWishlistStore()
    await store.initialize()
    await expect(store.setSaved(p(1), true)).resolves.toBe(true)
    await expect(store.setSaved(p(1), true)).resolves.toBe(true)
    expect(store.savedIds).toEqual([p(1)])
    store.busy = true
    await expect(store.setSaved(p(2), true)).resolves.toBe(false)
  })
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear(); vi.resetAllMocks() })
  it('persists a guest save and restores it in another store instance', async () => {
    api.getShopifyCustomerSession.mockResolvedValue({ user: null })
    const store = useWishlistStore()
    await store.initialize()
    await store.toggle(p(1))
    expect(JSON.parse(localStorage.getItem(GUEST_WISHLIST_KEY)!)).toEqual([p(1)])
    setActivePinia(createPinia())
    const reloaded = useWishlistStore()
    await reloaded.initialize()
    expect(reloaded.productIds).toEqual([p(1)])
  })
  it('keeps guest items when merging fails and clears them only after a successful retry', async () => {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify([p(1)]))
    api.getShopifyCustomerSession.mockResolvedValue({ user: { id: 'customer', email: '' } })
    api.getShopifyWishlist.mockResolvedValue({ productIds: [p(2)] })
    api.changeShopifyWishlist.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ productIds: [p(2), p(1)] })
    const store = useWishlistStore()
    await store.initialize()
    expect(JSON.parse(localStorage.getItem(GUEST_WISHLIST_KEY)!)).toEqual([p(1)])
    expect(store.error).toBeTruthy()
    await store.initialize(true)
    expect(store.productIds).toEqual([p(2), p(1)])
    expect(JSON.parse(localStorage.getItem(GUEST_WISHLIST_KEY)!)).toEqual([])
  })
  it('does not show another customers saved products after a session change', async () => {
    api.getShopifyCustomerSession.mockResolvedValueOnce({ user: { id: 'a', email: '' } }).mockResolvedValueOnce({ user: { id: 'b', email: '' } })
    api.getShopifyWishlist.mockResolvedValueOnce({ productIds: [p(1)] }).mockRejectedValueOnce(new Error('offline'))
    const store = useWishlistStore()
    await store.initialize()
    await store.initialize(true)
    expect(store.productIds).toEqual([])
    expect(store.ready).toBe(false)
  })
  it('lets a customer remove a guest item that could not be merged', async () => {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify([p(1)]))
    api.getShopifyCustomerSession.mockResolvedValue({ user: { id: 'customer', email: '' }, sessionKey: 'binding' })
    api.getShopifyWishlist.mockResolvedValue({ productIds: [p(2)] })
    api.changeShopifyWishlist.mockRejectedValue(new Error('The guest product was deleted'))
    const store = useWishlistStore()
    await store.initialize()
    expect(store.savedIds).toEqual([p(2), p(1)])
    await store.setSaved(p(1), false)
    expect(store.savedIds).toEqual([p(2)])
    expect(JSON.parse(localStorage.getItem(GUEST_WISHLIST_KEY)!)).toEqual([])
  })
  it('clears private state if the account changes between reading and merging', async () => {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify([p(1)]))
    api.getShopifyCustomerSession.mockResolvedValue({ user: { id: 'old', email: '' }, sessionKey: 'old-binding' })
    api.getShopifyWishlist.mockResolvedValue({ productIds: [p(2)] })
    api.changeShopifyWishlist.mockRejectedValue({ status: 409 })
    const store = useWishlistStore()
    await store.initialize()
    expect(store.user).toBeNull()
    expect(store.productIds).toEqual([])
    expect(store.ready).toBe(false)
    expect(JSON.parse(localStorage.getItem(GUEST_WISHLIST_KEY)!)).toEqual([p(1)])
  })
})
