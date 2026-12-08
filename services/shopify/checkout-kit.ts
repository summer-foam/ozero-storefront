import type { CheckoutKitReceipt, CheckoutKitResult, CheckoutKitState } from '~~/types/checkout-kit'

interface CheckoutElement extends EventTarget {
  src: string
  open(): void
  close(): void
  focus(): void
  remove(): void
}

function receiptFrom(detail: unknown, checkoutUrl: string): CheckoutKitReceipt | null {
  const checkout = (detail as { checkout?: { status?: unknown; buyer?: { email?: unknown }; order?: { id?: unknown; label?: unknown; permalinkUrl?: unknown } } } | null)?.checkout
  if (checkout?.status !== 'completed' || typeof checkout.order?.id !== 'string' || !checkout.order.id) return null
  const receipt: CheckoutKitReceipt = {}
  if (typeof checkout.order.label === 'string') receipt.label = checkout.order.label.slice(0, 100)
  try {
    const url = new URL(String(checkout.order.permalinkUrl))
    // A status link can carry order access credentials. Never send it to another origin.
    if (url.origin === new URL(checkoutUrl).origin && url.protocol === 'https:' && !url.username && !url.password && !url.port) receipt.orderUrl = url.href
  } catch { /* The local thank-you page can link to order lookup instead. */ }
  const id = checkout.order.id
  const orderId = /^gid:\/\/shopify\/Order\/\d+$/.test(id) ? id : /^\d+$/.test(id) ? `gid://shopify/Order/${id}` : ''
  const email = typeof checkout.buyer?.email === 'string' ? checkout.buyer.email.trim().toLowerCase() : ''
  if (orderId && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    receipt.guestLookup = { orderNumber: (receipt.label ?? '').slice(0, 64), orderId, email }
  }
  return receipt
}

/** The SDK validates protocol messages and their window/origin before emitting these events. */
export function createCheckoutKitSession(element: CheckoutElement, onChange: (state: CheckoutKitState) => void = () => {}) {
  let state: CheckoutKitState = { status: 'ready', events: ['prepared'] }
  let settled = false
  let disposed = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let resolve!: (result: CheckoutKitResult) => void
  const result = new Promise<CheckoutKitResult>(done => { resolve = done })
  const listeners: Array<[string, EventListener]> = []
  function update(status: CheckoutKitState['status'], event: string, receipt?: CheckoutKitReceipt) {
    state = { status, events: [...state.events.slice(-19), event], ...(receipt ? { receipt } : {}) }
    onChange(state)
  }
  function finish(value: CheckoutKitResult) {
    if (settled) return
    settled = true
    clearTimeout(timer)
    update(value.status, value.status === 'completed' ? 'complete' : 'close', value.receipt)
    resolve(value)
  }
  function listen(name: string, handler: (event: CustomEvent) => void) {
    const listener: EventListener = event => { if (!settled) handler(event as CustomEvent) }
    listeners.push([name, listener])
    element.addEventListener(name, listener)
  }
  listen('start', () => { clearTimeout(timer); update('active', 'start') })
  listen('complete', event => {
    const receipt = receiptFrom(event.detail, element.src)
    if (!receipt) { update('error', 'invalid-completion'); return }
    // Settle before close(): the SDK synchronously emits close from close().
    finish({ status: 'completed', receipt })
    element.close()
  })
  listen('close', () => finish({ status: 'closed' }))
  listen('error', () => { clearTimeout(timer); update('error', 'error') })
  listen('blocked', () => { clearTimeout(timer); update('unconfirmed', 'blocked') })
  onChange(state)
  function cancel() {
    if (settled) return
    finish({ status: 'closed' })
    element.close()
  }
  return {
    get state() { return state },
    result,
    open() {
      if (settled || state.status !== 'ready') return
      update('opening', 'open')
      timer = setTimeout(() => { if (!settled && state.status === 'opening') update('unconfirmed', 'no-start-event') }, 15000)
      try { element.open() } catch { clearTimeout(timer); update('error', 'open-error') }
    },
    focus() { if (!settled) element.focus() },
    cancel,
    dispose() {
      if (disposed) return
      disposed = true
      cancel()
      for (const [name, listener] of listeners) element.removeEventListener(name, listener)
      element.remove()
    },
  }
}
