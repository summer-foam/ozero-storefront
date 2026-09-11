import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getShopifyCustomerSession, getShopifyWishlist, changeShopifyWishlist } from '~~/services/api/wishlist'
import { applyWishlistChange, readGuestWishlist, GUEST_WISHLIST_KEY, validateWishlistIds } from '~~/utils/wishlist'
import type { AuthUser } from '~~/types/auth'

export const useWishlistStore = defineStore('wishlist', () => {
  const user = ref<AuthUser | null>(null)
  const productIds = ref<string[]>([])
  const pendingGuestIds = ref<string[]>([])
  const savedIds = computed(() => [...new Set([...productIds.value, ...pendingGuestIds.value])])
  const busy = ref(false)
  const ready = ref(false)
  const error = ref('')
  const authenticated = computed(() => !!user.value)
  let sessionKey = ''
  let inFlight: Promise<void> | undefined

  function errorCode(cause: unknown) {
    const status = (cause as { status?: number; statusCode?: number })?.status ?? (cause as { statusCode?: number })?.statusCode
    if (status === 401) return 'sessionExpired'
    if (status === 409) return 'accountChanged'
    if (status === 400 || (cause instanceof Error && cause.message.includes('128'))) return 'limitError'
    return 'updateError'
  }

  function handleFailure(cause: unknown) {
    error.value = errorCode(cause)
    if (error.value === 'sessionExpired' || error.value === 'accountChanged') {
      user.value = null; productIds.value = []; ready.value = false; sessionKey = ''
    }
  }

  async function initialize(force = false): Promise<void> {
    if (import.meta.server) return
    if (inFlight) return inFlight
    if (busy.value || (ready.value && !force)) return
    inFlight = (async () => {
      busy.value = true
      error.value = ''
      ready.value = false
      try {
        const guest = readGuestWishlist(localStorage)
        pendingGuestIds.value = guest
        const session = await getShopifyCustomerSession()
        if (session.user?.id !== user.value?.id) productIds.value = []
        user.value = session.user
        sessionKey = session.sessionKey || ''
        if (!session.user) productIds.value = guest
        else {
          const saved = await getShopifyWishlist(sessionKey)
          productIds.value = validateWishlistIds(saved.productIds)
          ready.value = true
          if (guest.length) {
            // Validate the full union before sending; never silently discard overflow.
            applyWishlistChange(productIds.value, { action: 'merge', productIds: guest })
            const merged = await changeShopifyWishlist({ action: 'merge', productIds: guest }, sessionKey)
            productIds.value = validateWishlistIds(merged.productIds)
            // Keep saves added by another tab while the request was in flight.
            const latest = readGuestWishlist(localStorage)
            const remaining = latest.filter(id => !guest.includes(id))
            localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(remaining))
            pendingGuestIds.value = remaining
          }
        }
        ready.value = true
      } catch (cause) { handleFailure(cause) }
      finally { busy.value = false }
    })().finally(() => { inFlight = undefined })
    return inFlight
  }

  async function setSaved(productId: string, saved: boolean): Promise<boolean> {
    if (import.meta.server || busy.value) return false
    if (!ready.value) await initialize(true)
    if (!ready.value || busy.value) return false
    busy.value = true
    error.value = ''
    const change = { action: saved ? 'add' as const : 'remove' as const, productIds: [productId] }
    try {
      if (user.value) {
        // A guest item rejected by Shopify can still be removed locally.
        if (saved || productIds.value.includes(productId)) {
          const response = await changeShopifyWishlist(change, sessionKey)
          productIds.value = validateWishlistIds(response.productIds)
        }
        if (!saved && pendingGuestIds.value.includes(productId)) {
          const remaining = readGuestWishlist(localStorage).filter(id => id !== productId)
          localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(remaining))
          pendingGuestIds.value = remaining
        }
      } else {
        const next = applyWishlistChange(readGuestWishlist(localStorage), change)
        localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next))
        productIds.value = next
        pendingGuestIds.value = next
      }
      return productIds.value.includes(productId) === saved && (!saved || !error.value)
    } catch (cause) {
      handleFailure(cause)
      return false
    } finally { busy.value = false }
  }

  const toggle = (productId: string) => setSaved(productId, !savedIds.value.includes(productId))
  return { user, productIds, pendingGuestIds, savedIds, busy, ready, error, authenticated, initialize, setSaved, toggle }
})
