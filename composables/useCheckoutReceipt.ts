import { onScopeDispose, ref, type Ref } from 'vue'
import { fetchSignedCheckoutReceipt, verifyCheckoutReceipt } from '~~/services/api/checkout-receipt'
import type { CheckoutKitReceipt, VerifiedOrderReceipt } from '~~/types/checkout-kit'

const MAX_PENDING_POLLS = 4
const DEFAULT_RETRY_MS = 2_000

export type CheckoutReceiptVerificationStatus = 'idle' | 'verifying' | 'verified' | 'pending' | 'unavailable'

export function useCheckoutReceipt(clientReceipt: Ref<CheckoutKitReceipt | null>) {
  const verifiedReceipt = ref<VerifiedOrderReceipt | null>(null)
  const status = ref<CheckoutReceiptVerificationStatus>('idle')

  let pollTimer: ReturnType<typeof setTimeout> | undefined
  let attempt = 0
  let revision = 0
  let disposed = false

  function clearPoll() {
    if (pollTimer !== undefined) {
      clearTimeout(pollTimer)
      pollTimer = undefined
    }
  }

  async function runVerification(force = false) {
    if (disposed) return
    clearPoll()
    if (force) attempt = 0
    const seq = ++revision
    const lookup = clientReceipt.value?.guestLookup

    status.value = verifiedReceipt.value ? status.value : 'verifying'
    try {
      const response = lookup?.orderId && lookup?.email
        ? await verifyCheckoutReceipt({
            orderId: lookup.orderId,
            orderNumber: lookup.orderNumber,
            email: lookup.email,
          })
        : await fetchSignedCheckoutReceipt()

      if (disposed || seq !== revision) return

      if (response.status === 'verified' && response.receipt) {
        verifiedReceipt.value = response.receipt
        status.value = 'verified'
        return
      }

      if (response.status === 'pending' && lookup?.orderId && lookup?.email) {
        status.value = 'pending'
        if (attempt < MAX_PENDING_POLLS) {
          attempt += 1
          const delay = Math.min(Math.max(response.retryAfterMs ?? DEFAULT_RETRY_MS, 500), 10_000)
          pollTimer = setTimeout(() => {
            void runVerification(false)
          }, delay)
        }
        return
      }

      status.value = verifiedReceipt.value ? 'verified' : 'unavailable'
    }
    catch {
      if (disposed || seq !== revision) return
      status.value = verifiedReceipt.value ? 'verified' : 'unavailable'
    }
  }

  onScopeDispose(() => {
    disposed = true
    clearPoll()
  })

  return {
    verifiedReceipt,
    status,
    verify: () => runVerification(true),
    refresh: () => runVerification(true),
  }
}
