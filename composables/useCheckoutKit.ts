import { browserGuestOrderSession } from '~~/utils/guest-order-session'
import type { useCart } from './useCart'
import type { CheckoutKitReceipt, CheckoutKitResult, CheckoutKitState } from '~~/types/checkout-kit'
import { createCheckoutKitSession } from '~~/services/shopify/checkout-kit'

/** Storefront checkout presentation. Shopify remains responsible for taking payment. */
export function useCheckoutKit(cart: Pick<ReturnType<typeof useCart>, 'proceedToCheckout' | 'cartStore'>) {
  const config = useRuntimeConfig().public
  const enabled = String(config.checkoutKitEnabled) === 'true'
  const { t } = useI18n()
  const state = shallowRef<CheckoutKitState>({ status: 'idle', events: [] })
  const receipt = useState<CheckoutKitReceipt | null>('checkout-kit-receipt', () => null)
  const trace = useState<string[]>('checkout-kit-trace', () => [])
  const localePath = useLocalePath()
  const router = useRouter()
  const market = useStorefrontMarket()
  let session: ReturnType<typeof createCheckoutKitSession> | undefined
  let running: Promise<void> | undefined
  let disposed = false
  let checkoutWindow: Window | null = null
  let cancelled = false

  function cancel() {
    cancelled = true
    session?.cancel()
    if (checkoutWindow && !checkoutWindow.closed) checkoutWindow.close()
    if (!session) state.value = { status: 'closed', events: trace.value }
  }

  async function run(target: string) {
    receipt.value = null
    browserGuestOrderSession().clear()
    trace.value = []
    state.value = { status: 'preparing', events: [] }
    let outcome: CheckoutKitResult | undefined
    let sourceCart = ''
    const popup = checkoutWindow
    // We own this reference, so closure detection doesn't depend on the SDK's
    // parent-focus heuristic. Never inspect the cross-origin checkout document.
    const closeTimer = popup ? setInterval(() => { if (popup.closed) cancel() }, 500) : undefined
    try {
      const ok = await cart.proceedToCheckout(popup ? async (url, cartId) => {
        if (cancelled || disposed || popup.closed) { cancel(); return }
        // The package root does not auto-register <shopify-checkout> in v4.0+.
        const { ShopifyCheckout } = await import('@shopify/checkout-kit')
        ShopifyCheckout.register()
        if (cancelled || disposed || popup.closed) { cancel(); return }
        const element = new ShopifyCheckout()
        element.src = url
        // Public SDK named-target support reuses the window reserved by the click.
        element.target = target
        element.logLevel = 'none'
        // Recovery controls live beside the cart's Checkout button.
        element.style.display = 'none'
        document.body.append(element)
        sourceCart = cartId
        session = createCheckoutKitSession(element, next => {
          state.value = next
          trace.value = next.events
        })
        session.open()
        outcome = await session.result
      } : undefined)
      clearInterval(closeTimer)
      session?.dispose()
      session = undefined
      if (disposed) return
      if (!ok) state.value = { status: 'error', events: [...trace.value, 'preparation-error'] }
      else if (!popup) state.value = { status: 'idle', events: [] }
      if (outcome?.status === 'completed') {
        receipt.value = outcome.receipt ?? {}
        browserGuestOrderSession().saveReceipt(receipt.value)
        // Query Shopify before clearing any cart; a null cart is not proof of payment.
        if (cart.cartStore.cartId === sourceCart) await cart.cartStore.syncRemoteCart(sourceCart)
        if (!disposed) await router.push(localePath('/checkout/complete'))
      }
    } finally {
      clearInterval(closeTimer)
      session?.dispose()
      session = undefined
      if (popup && !popup.closed) popup.close()
      checkoutWindow = null
    }
  }
  function start() {
    if (!enabled || running || disposed || cart.cartStore.checkoutPending || cart.cartStore.itemActionPending) return
    cancelled = false
    const target = `ozero-checkout-${crypto.randomUUID()}`
    // Reserve synchronously, before cart validation or dynamic SDK import can
    // consume user activation. Null means blocked: use standard checkout below.
    try { checkoutWindow = window.open('about:blank', target, 'popup,width=600,height=720') } catch { checkoutWindow = null }
    if (checkoutWindow) {
      try {
        checkoutWindow.document.title = t('commerce.checkoutKit.title')
        checkoutWindow.document.body.textContent = t('commerce.checkoutKit.states.preparing')
        checkoutWindow.document.body.style.cssText = 'margin:0;padding:48px 24px;font:16px/1.6 system-ui,sans-serif;color:#171717;background:#fff;text-align:center'
      } catch { /* A browser may restrict access to the initial document. */ }
    }
    running = run(target).finally(() => { running = undefined })
    return running
  }
  async function standard() {
    cancel()
    await running
    if (!disposed) {
      state.value = { status: 'idle', events: [] }
      // Always prepare a fresh URL again for the regular-checkout fallback.
      await cart.proceedToCheckout()
    }
  }
  watch(() => market.countryCode.value, () => { if (running) cancel() }, { flush: 'sync' })
  watch(() => cart.cartStore.invalidationRevision, () => { if (running) cancel() }, { flush: 'sync' })
  onScopeDispose(() => { disposed = true; cancel(); session?.dispose() })
  return {
    enabled, state, start, standard,
    focus: () => checkoutWindow?.focus(),
    cancel,
  }
}
