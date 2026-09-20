import type { CheckoutKitReceipt } from '../types/checkout-kit'
import type { GuestOrder, GuestOrderLookupInput } from '../types/guest-order'

type TabStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
interface GuestOrderSession { receipt: CheckoutKitReceipt; order?: GuestOrder }
const KEY = 'ozero:guest-order-tab:v1'
const numberKey = (value: string) => value.trim().replace(/^#/, '').toLowerCase()

function cleanReceipt(value: CheckoutKitReceipt): CheckoutKitReceipt {
  const receipt: CheckoutKitReceipt = {}
  if (typeof value.label === 'string') receipt.label = value.label.slice(0, 100)
  const input = value.guestLookup
  if (input && typeof input.orderNumber === 'string' && input.orderNumber.length <= 64
    && typeof input.orderId === 'string' && /^gid:\/\/shopify\/Order\/\d{1,20}$/.test(input.orderId)
    && typeof input.email === 'string' && input.email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    receipt.guestLookup = { orderNumber: input.orderNumber, orderId: input.orderId, email: input.email }
  }
  // Never persist the privileged Shopify URL, CAPTCHA or the full SDK payload.
  return receipt
}

export function createGuestOrderSession(storage?: TabStorage) {
  function clear() { try { storage?.removeItem(KEY) } catch { /* Storage can be blocked. */ } }
  function read(orderNumber = ''): GuestOrderSession | null {
    try {
      const raw = JSON.parse(storage?.getItem(KEY) ?? 'null')
      if (!raw || raw.version !== 1 || !raw.receipt || typeof raw.receipt !== 'object') return null
      const receipt = cleanReceipt(raw.receipt)
      const order = raw.order && typeof raw.order.number === 'string' && Array.isArray(raw.order.items)
        && Array.isArray(raw.order.shipments) && raw.order.totals && typeof raw.order.createdAt === 'string'
        ? raw.order as GuestOrder : undefined
      if (orderNumber && ![receipt.label, receipt.guestLookup?.orderNumber, order?.number].some(value => value && numberKey(value) === numberKey(orderNumber))) return null
      return { receipt, ...(receipt.guestLookup && order ? { order } : {}) }
    } catch { clear(); return null }
  }
  function write(value: GuestOrderSession) {
    try { storage?.setItem(KEY, JSON.stringify({ version: 1, ...value })) } catch { /* Checkout must still complete. */ }
  }
  return {
    read, clear,
    saveReceipt(receipt: CheckoutKitReceipt) { write({ receipt: cleanReceipt(receipt) }) },
    saveOrder(input: GuestOrderLookupInput, order: GuestOrder) {
      const saved = read()
      const identity = saved?.receipt.guestLookup
      if (!saved || !identity || identity.orderId !== input.orderId || identity.email !== input.email || identity.orderNumber !== input.orderNumber) return
      write({ receipt: saved.receipt, order })
    },
  }
}

export function browserGuestOrderSession() {
  try { return createGuestOrderSession(window.sessionStorage) } catch { return createGuestOrderSession() }
}
