import type { Ref } from 'vue'
import type { CheckoutKitReceipt } from '~~/types/checkout-kit'
import type { GuestOrderLookupInput } from '~~/types/guest-order'
import { browserGuestOrderSession } from '~~/utils/guest-order-session'

/** Page-owned orchestration; only checkout-derived identity is automatically submitted. */
export function useGuestOrderPage(orderNumber: Ref<string>) {
  const lookup = useGuestOrderLookup()
  const receipt = useState<CheckoutKitReceipt | null>('checkout-kit-receipt', () => null)
  const automaticInput = shallowRef<GuestOrderLookupInput | null>(null)
  const ready = ref(false)
  let generation = 0
  function restore() {
    generation++
    lookup.clear()
    const session = browserGuestOrderSession()
    // Keep the in-memory completion usable when sessionStorage is unavailable.
    const saved = session.read(orderNumber.value)
    const memory = receipt.value?.guestLookup
    const key = (value: string) => value.trim().replace(/^#/, '').toLowerCase()
    const memoryMatches = !orderNumber.value || key(orderNumber.value) === key(memory?.orderNumber ?? '')
    automaticInput.value = saved?.receipt.guestLookup ?? (memoryMatches ? memory ?? null : null)
    if (automaticInput.value && saved?.order) lookup.order.value = saved.order
    ready.value = true
  }
  async function submit(input: GuestOrderLookupInput) {
    const current = ++generation
    await lookup.lookup(input)
    if (current === generation && lookup.order.value && automaticInput.value) {
      browserGuestOrderSession().saveOrder(input, lookup.order.value)
    }
  }
  function manual() {
    generation++
    browserGuestOrderSession().clear()
    receipt.value = null
    automaticInput.value = null
    lookup.clear()
  }
  function refresh() {
    generation++
    lookup.clear()
    if (automaticInput.value) automaticInput.value = { ...automaticInput.value }
  }
  onMounted(restore)
  watch(orderNumber, () => { if (ready.value) restore() })
  onBeforeUnmount(() => { generation++; lookup.clear() })
  return { ...lookup, ready, automaticInput, submit, manual, refresh }
}
