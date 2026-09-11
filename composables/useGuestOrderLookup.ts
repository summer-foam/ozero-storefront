import { ref } from 'vue'
import { getGuestOrder } from '~~/services/api/guest-order'
import type { GuestOrder, GuestOrderErrorCode, GuestOrderLookupInput } from '~~/types/guest-order'

export function useGuestOrderLookup(request: (input: GuestOrderLookupInput) => Promise<GuestOrder> = getGuestOrder) {
  const order = ref<GuestOrder | null>(null)
  const pending = ref(false)
  const errorCode = ref<GuestOrderErrorCode>('')
  let revision = 0
  function clear() { revision++; order.value = null; pending.value = false; errorCode.value = '' }
  async function lookup(input: GuestOrderLookupInput) {
    clear()
    const current = revision
    pending.value = true
    try {
      const result = await request(input)
      if (revision === current) order.value = result
    } catch (error) {
      if (revision !== current) return
      const value = error as { status?: number; statusCode?: number; response?: { status?: number } }
      const code = value.statusCode ?? value.status ?? value.response?.status
      errorCode.value = code === 404 ? 'notFound' : code === 429 ? 'rateLimited' : code === 403 ? 'verification' : code === 400 ? 'invalid' : 'unavailable'
    } finally { if (revision === current) pending.value = false }
  }
  return { order, pending, errorCode, lookup, clear }
}
