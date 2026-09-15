// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useCheckoutKit } from '../../../composables/useCheckoutKit'

mockNuxtImport('useRuntimeConfig', () => () => ({ public: { checkoutKitEnabled: true, 'seo-utils': { canonicalQueryWhitelist: [] } }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } }))
mockNuxtImport('useStorefrontMarket', () => () => ({ countryCode: { value: 'US' } }))
mockNuxtImport('useLocalePath', () => () => (path: string) => path)
const wrappers: ReturnType<typeof mount>[] = []
beforeEach(() => { useState('checkout-kit-receipt').value = null })
afterEach(() => { wrappers.splice(0).forEach(wrapper => wrapper.unmount()); vi.restoreAllMocks() })

function setup() {
  const ready = Promise.withResolvers<boolean>()
  const popup = { closed: false, document: document.implementation.createHTMLDocument(), close: vi.fn(), focus: vi.fn() }
  popup.close.mockImplementation(() => { popup.closed = true })
  const open = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
  const store = { cartId: 'cart-1', checkoutPending: false, itemActionPending: false, syncRemoteCart: vi.fn() }
  const regular = vi.fn()
  let kit!: ReturnType<typeof useCheckoutKit>
  const flow = {
    cartStore: store,
    async proceedToCheckout(present?: (url: string, id: string) => void | Promise<void>) {
      store.checkoutPending = true
      try {
        if (!await ready.promise) return false
        if (present) await present('https://store.myshopify.com/checkouts/cn/fresh', 'cart-1')
        else regular()
        return true
      } finally { store.checkoutPending = false }
    },
  }
  const wrapper = mount(defineComponent({ setup() {
    kit = useCheckoutKit(flow as Parameters<typeof useCheckoutKit>[0])
    return () => null
  } }))
  wrappers.push(wrapper)
  return { kit, ready, popup, open, store, regular, wrapper }
}

it('opens during the click, then automatically loads validated checkout into the same named window', async () => {
  const { kit, ready, popup, open, store } = setup()
  const pending = kit.start()
  expect(open).toHaveBeenCalledTimes(1)
  expect(open.mock.calls[0]![0]).toBe('about:blank')
  const name = open.mock.calls[0]![1]
  expect(name).toMatch(/^ozero-checkout-/)
  expect(popup.document.body.textContent).toBeTruthy()
  expect(document.querySelector('shopify-checkout')).toBeNull()
  expect(store.checkoutPending).toBe(true)
  ready.resolve(true)
  await vi.waitFor(() => expect(kit.state.value.status).toBe('opening'))
  expect(open).toHaveBeenCalledTimes(2)
  expect(open.mock.calls[1]![1]).toBe(name)
  expect(String(open.mock.calls[1]![0])).toContain('ck_version=4.0.0-alpha.4')
  expect(String(open.mock.calls[1]![0])).toContain('/checkouts/cn/fresh')
  kit.cancel()
  await pending
  expect(popup.closed).toBe(true)
  expect(store.checkoutPending).toBe(false)
})
it('automatically falls back to validated current-tab checkout if the browser blocks the popup', async () => {
  const { kit, ready, open, regular } = setup()
  open.mockReturnValue(null)
  ready.resolve(true)
  await kit.start()
  expect(regular).toHaveBeenCalledTimes(1)
  expect(document.querySelector('shopify-checkout')).toBeNull()
  expect(useState('checkout-kit-receipt').value).toBeNull()
})
it('does not reopen a window closed during checkout preparation', async () => {
  const { kit, ready, popup, open, store } = setup()
  const pending = kit.start()
  popup.closed = true
  ready.resolve(true)
  await pending
  expect(open).toHaveBeenCalledTimes(1)
  expect(kit.state.value.status).toBe('closed')
  expect(store.checkoutPending).toBe(false)
  expect(store.syncRemoteCart).not.toHaveBeenCalled()
})
it('closes the loading window when validation fails', async () => {
  const { kit, ready, popup, store } = setup()
  ready.resolve(false)
  await kit.start()
  expect(popup.closed).toBe(true)
  expect(kit.state.value.status).toBe('error')
  expect(store.checkoutPending).toBe(false)
})
it('detects direct window closure without waiting for a parent focus event', async () => {
  const { kit, ready, popup, store } = setup()
  ready.resolve(true)
  const pending = kit.start()
  await vi.waitFor(() => expect(kit.state.value.status).toBe('opening'))
  popup.closed = true
  await vi.waitFor(() => expect(kit.state.value.status).toBe('closed'), { timeout: 2000 })
  await pending
  expect(store.checkoutPending).toBe(false)
  expect(store.syncRemoteCart).not.toHaveBeenCalled()
  expect(useState('checkout-kit-receipt').value).toBeNull()
})
it('ignores repeated checkout clicks and closes the preparing window on unmount', async () => {
  const { kit, ready, popup, open, wrapper } = setup()
  const pending = kit.start()
  kit.start()
  expect(open).toHaveBeenCalledTimes(1)
  wrapper.unmount()
  expect(popup.closed).toBe(true)
  ready.resolve(true)
  await pending
  expect(open).toHaveBeenCalledTimes(1)
  expect(document.querySelector('shopify-checkout')).toBeNull()
})
it('does not open a window while another cart action is pending', () => {
  const { kit, store, open } = setup()
  store.itemActionPending = true
  kit.start()
  expect(open).not.toHaveBeenCalled()
  expect(kit.state.value.status).toBe('idle')
})
