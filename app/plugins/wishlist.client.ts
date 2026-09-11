import { GUEST_WISHLIST_KEY } from '~~/utils/wishlist'

export default defineNuxtPlugin(() => {
  if (useRuntimeConfig().public.useMock) return
  const store = useWishlistStore()
  onNuxtReady(() => { void store.initialize() })
  window.addEventListener('focus', () => { void store.initialize(true) })
  window.addEventListener('storage', (event) => {
    if (event.key === GUEST_WISHLIST_KEY) void store.initialize(true)
  })
  // BFCache restores must re-check identity before displaying private saved products.
  window.addEventListener('pageshow', (event) => { if (event.persisted) void store.initialize(true) })
})
