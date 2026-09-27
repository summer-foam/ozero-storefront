// @vitest-environment nuxt

import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { useNewsletterPopup } from '../../../composables/useNewsletterPopup'
import { NEWSLETTER_PROMOTION_ENABLED } from '../../../config/newsletter-offer'
import { useCartStore } from '../../../stores/cart'
import { useUiStore } from '../../../stores/ui'

const routeMock = vi.hoisted(() => ({
  path: '/',
  fullPath: '/',
  meta: {},
  query: {},
  params: {},
  hash: '',
  matched: [],
  name: undefined,
}))

mockNuxtImport('useRoute', () => () => routeMock)

const privacy = vi.hoisted(() => ({
  initialize: vi.fn(async () => {}),
  getPermissions: vi.fn(() => ({ ready: false, analytics: false, marketing: false, saleOfData: false })),
  hasConsent: vi.fn<() => boolean | null>(() => true),
  subscribe: vi.fn<(listener: () => void) => () => void>(() => () => {}),
  dispose: vi.fn(),
}))
vi.mock('~~/services/analytics/shopify-privacy.client', () => ({
  createShopifyPrivacyController: () => privacy,
}))

type NewsletterPopupState = ReturnType<typeof useNewsletterPopup>

async function mountPopup(enabled = true) {
  let popup!: NewsletterPopupState
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      popup = useNewsletterPopup(enabled)
      return () => null
    },
  }))
  return { popup, wrapper }
}

describe('useNewsletterPopup', () => {
  beforeEach(async () => {
    privacy.hasConsent.mockReset().mockReturnValue(true)
    privacy.subscribe.mockClear()
    localStorage.clear()
    sessionStorage.clear()
    routeMock.path = '/'
    routeMock.fullPath = '/'
    vi.useFakeTimers()
  })

  afterEach(() => {
    useUiStore().closeSearch()
    useCartStore().close()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('opens after the newsletter delay when it has not been blocked', async () => {
    const { popup, wrapper } = await mountPopup()

    expect(popup.isOpen.value).toBe(false)

    await vi.advanceTimersByTimeAsync(7999)
    expect(popup.isOpen.value).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    expect(popup.isOpen.value).toBe(true)
    expect(popup.trigger.value).toBe('delay')
    expect(sessionStorage.getItem('newsletter_popup_seen_session')).toBe('true')

    wrapper.unmount()
  })

  it('does not auto-open while the close cooldown is active', async () => {
    const first = await mountPopup()
    first.popup.open('manual')
    first.popup.close()
    await nextTick()

    expect(first.popup.isOpen.value).toBe(false)
    expect(Number(localStorage.getItem('newsletter_popup_closed_until'))).toBe(Date.now() + 7 * 24 * 60 * 60 * 1000)
    first.wrapper.unmount()

    const second = await mountPopup()
    await vi.advanceTimersByTimeAsync(8000)

    expect(second.popup.isOpen.value).toBe(false)
    second.wrapper.unmount()
  })

  it('does not auto-open after the visitor has subscribed', async () => {
    localStorage.setItem('newsletter_popup_subscribed', 'true')
    const { popup, wrapper } = await mountPopup()

    await vi.advanceTimersByTimeAsync(8000)

    expect(popup.isOpen.value).toBe(false)
    wrapper.unmount()
  })

  it('does not auto-open again in the same browser session', async () => {
    sessionStorage.setItem('newsletter_popup_seen_session', 'true')
    const { popup, wrapper } = await mountPopup()

    await vi.advanceTimersByTimeAsync(8000)

    expect(popup.isOpen.value).toBe(false)
    wrapper.unmount()
  })

  it('opens once for desktop exit intent when the pointer leaves above the viewport', async () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1280)
    const { popup, wrapper } = await mountPopup()

    document.dispatchEvent(new MouseEvent('mouseleave', { clientY: -1 }))
    await nextTick()

    expect(popup.isOpen.value).toBe(true)
    expect(popup.trigger.value).toBe('exit_intent')

    popup.close()
    document.dispatchEvent(new MouseEvent('mouseleave', { clientY: -1 }))
    await nextTick()

    expect(popup.isOpen.value).toBe(false)
    wrapper.unmount()
  })

  it('does not auto-open on checkout or payment pages', async () => {
    routeMock.path = '/checkout'
    routeMock.fullPath = '/checkout'
    const checkout = await mountPopup()
    await vi.advanceTimersByTimeAsync(8000)
    document.dispatchEvent(new MouseEvent('mouseleave', { clientY: -1 }))

    expect(checkout.popup.isOpen.value).toBe(false)
    checkout.wrapper.unmount()

    routeMock.path = '/payment/success'
    routeMock.fullPath = '/payment/success'
    const payment = await mountPopup()
    await vi.advanceTimersByTimeAsync(8000)

    expect(payment.popup.isOpen.value).toBe(false)
    payment.wrapper.unmount()
  })

  it('does not auto-open while search or cart overlays are already open', async () => {
    const search = await mountPopup()
    useUiStore().openSearch()

    await vi.advanceTimersByTimeAsync(8000)
    document.dispatchEvent(new MouseEvent('mouseleave', { clientY: -1 }))

    expect(search.popup.isOpen.value).toBe(false)
    search.wrapper.unmount()
    useUiStore().closeSearch()

    const cart = await mountPopup()
    useCartStore().open()

    await vi.advanceTimersByTimeAsync(8000)
    document.dispatchEvent(new MouseEvent('mouseleave', { clientY: -1 }))

    expect(cart.popup.isOpen.value).toBe(false)
    cart.wrapper.unmount()
    useCartStore().close()
  })

  it('persists subscribed and coupon copied state through explicit markers', async () => {
    const { popup, wrapper } = await mountPopup()

    popup.markSubscribed()
    popup.markCouponCopied()

    expect(localStorage.getItem('newsletter_popup_subscribed')).toBe('true')
    expect(localStorage.getItem('newsletter_coupon_copied')).toBe('true')
    wrapper.unmount()
  })

  it.each([false, null])('waits for a cookie decision (%s) before automatic promotions', async (consent) => {
    privacy.hasConsent.mockReturnValue(consent)
    const { popup, wrapper } = await mountPopup()
    await vi.advanceTimersByTimeAsync(8000)
    document.dispatchEvent(new MouseEvent('mouseleave', { clientY: -1 }))
    expect(popup.isOpen.value).toBe(false)
    expect(sessionStorage.getItem('newsletter_popup_seen_session')).toBeNull()
    privacy.hasConsent.mockReturnValue(true)
    for (const [listener] of privacy.subscribe.mock.calls) listener()
    await vi.advanceTimersByTimeAsync(7999)
    expect(popup.isOpen.value).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(popup.isOpen.value).toBe(true)
    wrapper.unmount()
  })

  it('keeps the promotion disabled without scheduling or listening for triggers', async () => {
    expect(NEWSLETTER_PROMOTION_ENABLED).toBe(false)
    const { popup, wrapper } = await mountPopup(false)
    expect(privacy.subscribe).not.toHaveBeenCalled()

    popup.open('manual')
    await vi.advanceTimersByTimeAsync(8000)
    document.dispatchEvent(new MouseEvent('mouseleave', { clientY: -1 }))

    expect(popup.isOpen.value).toBe(false)
    expect(sessionStorage.getItem('newsletter_popup_seen_session')).toBeNull()
    wrapper.unmount()
  })
})
