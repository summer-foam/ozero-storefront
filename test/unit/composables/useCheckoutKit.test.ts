// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCheckoutKit } from '../../../composables/useCheckoutKit'

const { runtime, market } = vi.hoisted(() => ({
  runtime: { public: { checkoutKitEnabled: true, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
  market: { countryCode: { value: 'US' } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)
mockNuxtImport('useStorefrontMarket', () => () => market)
mockNuxtImport('useLocalePath', () => () => (path: string) => path)

const wrappers: ReturnType<typeof mount>[] = []
beforeEach(() => {
  runtime.public.checkoutKitEnabled = true
  useState('checkout-kit-receipt').value = null
  vi.spyOn(window, 'open').mockReturnValue(makePopup() as unknown as Window)
})
afterEach(() => { for (const wrapper of wrappers.splice(0)) wrapper.unmount(); vi.restoreAllMocks() })

function setup() {
  let kit!: ReturnType<typeof useCheckoutKit>
  const store = { cartId: 'cart-1', syncRemoteCart: vi.fn(async () => true) }
  const regular = vi.fn()
  const flow = {
    cartStore: store,
    async proceedToCheckout(present?: (url: string, id: string) => void | Promise<void>) {
      if (present) await present('https://store.myshopify.com/checkouts/cn/fresh', 'cart-1')
      else regular()
      return true
    },
  }
  wrappers.push(mount(defineComponent({ setup() {
    kit = useCheckoutKit(flow as Parameters<typeof useCheckoutKit>[0])
    return () => null
  } })))
  return { get kit() { return kit }, store, regular }
}

function makePopup() {
  const value = { closed: false, document: document.implementation.createHTMLDocument(), close: vi.fn(), focus: vi.fn() }
  value.close.mockImplementation(() => { value.closed = true })
  return value
}

describe('Nuxt Checkout Kit integration', () => {
  it('detects a manually closed popup and can open another Kit session without completing the order', async () => {
    await useRouter().push('/cart')
    const { kit, store } = setup()
    const firstPopup = makePopup()
    const secondPopup = makePopup()
    const open = vi.spyOn(window, 'open')
      .mockReturnValueOnce(firstPopup as unknown as Window)
      .mockReturnValueOnce(firstPopup as unknown as Window)
      .mockReturnValueOnce(secondPopup as unknown as Window)
      .mockReturnValueOnce(secondPopup as unknown as Window)
    const first = kit.start()
    await vi.waitFor(() => expect(kit.state.value.status).toBe('opening'))
    const firstElement = document.querySelector('shopify-checkout')!
    // Exercise the real SDK's popup.closed + window focus detection, not an
    // injected ec.close event that would bypass its cancellation behavior.
    firstPopup.closed = true
    window.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(kit.state.value.status).toBe('closed'))
    await first
    expect(store.cartId).toBe('cart-1')
    expect(store.syncRemoteCart).not.toHaveBeenCalled()
    expect(useState('checkout-kit-receipt').value).toBeNull()
    expect(useRouter().currentRoute.value.path).toBe('/cart')

    const second = kit.start()
    await vi.waitFor(() => expect(kit.state.value.status).toBe('opening'))
    expect(open).toHaveBeenCalledTimes(4)
    expect(document.querySelector('shopify-checkout')).not.toBe(firstElement)
    kit.cancel()
    await second
    expect(secondPopup.close).toHaveBeenCalledTimes(1)
    expect(useState('checkout-kit-receipt').value).toBeNull()
  })
  it('keeps a failed payment session open and returns only after a successful retry', async () => {
    await useRouter().push('/cart')
    const { kit, store } = setup()
    const popup = makePopup()
    const open = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
    const pending = kit.start()
    await vi.waitFor(() => expect(kit.state.value.status).toBe('opening'))
    const element = document.querySelector('shopify-checkout')!
    element.dispatchEvent(new CustomEvent('ec.error', { detail: {
      error: { messages: [{ severity: 'recoverable', code: 'card_declined' }] },
    } }))
    expect(kit.state.value.status).toBe('error')
    expect(popup.close).not.toHaveBeenCalled()
    expect(useState('checkout-kit-receipt').value).toBeNull()
    expect(useRouter().currentRoute.value.path).toBe('/cart')
    expect(store.syncRemoteCart).not.toHaveBeenCalled()
    kit.focus()
    expect(popup.focus).toHaveBeenCalledTimes(1)
    // The payment retry is inside the same Shopify window. It does not open
    // another checkout or resolve our pending session until completion.
    element.dispatchEvent(new CustomEvent('ec.complete', { detail: {
      checkout: { status: 'completed', order: { id: 'order-retry', label: '#1002', permalinkUrl: 'https://store.myshopify.com/orders/2' } },
    } }))
    await pending
    expect(open).toHaveBeenCalledTimes(2)
    expect(popup.close).toHaveBeenCalledTimes(1)
    expect(store.syncRemoteCart).toHaveBeenCalledTimes(1)
    expect(useState('checkout-kit-receipt').value).toEqual({ label: '#1002', orderUrl: 'https://store.myshopify.com/orders/2' })
    expect(useRouter().currentRoute.value.path).toBe('/checkout/complete')
    expect(kit.state.value.events).toEqual(['prepared', 'open', 'ec.error', 'ec.complete'])
  })
  it('loads the real SDK only in the browser and returns to the local acknowledgement on completion', async () => {
    await useRouter().push('/cart')
    const { kit, store } = setup()
    const popup = makePopup()
    const open = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
    const pending = kit.start()
    await vi.waitFor(() => expect(kit.state.value.status).toBe('opening'))
    expect(open).toHaveBeenCalledTimes(2)
    expect(String(open.mock.calls[1]![0])).toContain('ck_version=4.0.0-alpha.4')
    document.querySelector('shopify-checkout')!.dispatchEvent(new CustomEvent('ec.complete', { detail: {
      checkout: { status: 'completed', order: { id: 'order-1', label: '#1001', permalinkUrl: 'https://store.myshopify.com/orders/1' } },
    } }))
    await pending
    expect(popup.close).toHaveBeenCalledTimes(1)
    expect(store.syncRemoteCart).toHaveBeenCalledWith('cart-1')
    expect(useRouter().currentRoute.value.path).toBe('/checkout/complete')
    expect(useState('checkout-kit-receipt').value).toEqual({ label: '#1001', orderUrl: 'https://store.myshopify.com/orders/1' })
    expect(document.querySelector('shopify-checkout')).toBeNull()
  })
  it('cancels and prepares regular checkout again without claiming success', async () => {
    const { kit, regular, store } = setup()
    const pending = kit.start()
    await vi.waitFor(() => expect(kit.state.value.status).toBe('opening'))
    await kit.standard()
    await pending
    expect(regular).toHaveBeenCalledTimes(1)
    expect(store.syncRemoteCart).not.toHaveBeenCalled()
    expect(useState('checkout-kit-receipt').value).toBeNull()
    expect(document.querySelector('shopify-checkout')).toBeNull()
  })
  it('leaves the standard checkout flow available when the experiment is disabled', () => {
    runtime.public.checkoutKitEnabled = false
    const { kit } = setup()
    expect(kit.enabled).toBe(false)
    expect(kit.start()).toBeUndefined()
    expect(document.querySelector('shopify-checkout')).toBeNull()
  })
})
