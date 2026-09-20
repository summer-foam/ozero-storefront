// @vitest-environment nuxt
import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TrackPage from '~~/app/pages/orders/track.vue'
import NumberPage from '~~/app/pages/orders/[orderNumber].vue'
import CheckoutComplete from '~~/app/pages/checkout/complete.vue'
import { browserGuestOrderSession } from '~~/utils/guest-order-session'
import type { GuestOrder } from '~~/types/guest-order'
import { getGuestOrder } from '~~/services/api/guest-order'

vi.mock('~~/services/api/guest-order', () => ({ getGuestOrder: vi.fn() }))
const order: GuestOrder = { number: '#1001', createdAt: '2026-09-20T00:00:00Z', cancelledAt: null, paymentStatus: 'paid', fulfillmentStatus: 'unfulfilled', currency: 'USD', taxesIncluded: false, totals: { subtotal: '20', discount: '0', shipping: '0', tax: '0', total: '20' }, items: [], shipments: [] }
const input = { orderNumber: '#1001', orderId: 'gid://shopify/Order/1', email: 'buyer@example.com' }
const receipt = { label: '#1001', guestLookup: input }
const stubs = { UButton: { props: ['to', 'disabled', 'type'], template: '<a v-if="to" :href="to"><slot /></a><button v-else :type="type" :disabled="disabled"><slot /></button>' }, UIcon: true, NuxtImg: true }
const render = (page: typeof TrackPage) => mount(page, { global: { stubs } })
beforeEach(async () => {
  browserGuestOrderSession().clear()
  useState('checkout-kit-receipt').value = null
  ;(useRuntimeConfig().public as Record<string, unknown>).guestOrderCaptchaProvider = 'none'
  vi.mocked(getGuestOrder).mockReset().mockResolvedValue(order)
  await useRouter().push('/orders/track')
})

describe('checkout to local guest details', () => {
  it('loads the completed order without fields, restores on refresh and returns to a form in a new tab', async () => {
    browserGuestOrderSession().saveReceipt(receipt)
    let page = render(TrackPage)
    await flushPromises()
    expect(getGuestOrder).toHaveBeenCalledExactlyOnceWith(input)
    expect(page.text()).toContain('#1001')
    expect(page.text()).toContain('Paid')
    expect(page.find('form').exists()).toBe(false)
    expect(page.html()).not.toContain(input.email)
    page.unmount()
    // Full reload: Nuxt memory is gone, this tab's sessionStorage remains.
    useState('checkout-kit-receipt').value = null
    page = render(TrackPage)
    await flushPromises()
    expect(page.text()).toContain('#1001')
    expect(getGuestOrder).toHaveBeenCalledTimes(1)
    page.unmount()
    // A normally opened tab starts without the previous tab's storage.
    browserGuestOrderSession().clear()
    page = render(TrackPage)
    await flushPromises()
    expect(page.find('form').exists()).toBe(true)
    expect(page.text()).not.toContain('Paid')
    expect((page.get('#track-order-email').element as HTMLInputElement).value).toBe('')
    page.unmount()
  })
  it('refreshes the displayed status explicitly and can discard the session to find another order', async () => {
    browserGuestOrderSession().saveReceipt(receipt)
    browserGuestOrderSession().saveOrder(input, order)
    const page = render(TrackPage)
    await flushPromises()
    vi.mocked(getGuestOrder).mockResolvedValue({ ...order, fulfillmentStatus: 'fulfilled' })
    await page.findAll('button').find(button => button.text() === 'Refresh order status')!.trigger('click')
    await flushPromises()
    expect(page.text()).toContain('Fulfilled')
    expect(getGuestOrder).toHaveBeenCalledExactlyOnceWith(input)
    await page.findAll('button').find(button => button.text() === 'Find another order')!.trigger('click')
    await flushPromises()
    expect(page.find('form').exists()).toBe(true)
    expect(browserGuestOrderSession().read()).toBeNull()
    page.unmount()
  })
  it('does not expose the previous order when a different order URL is opened', async () => {
    browserGuestOrderSession().saveReceipt(receipt)
    browserGuestOrderSession().saveOrder(input, order)
    await useRouter().push('/orders/1002')
    const page = render(NumberPage)
    await flushPromises()
    expect(page.find('form').exists()).toBe(true)
    expect(page.text()).not.toContain('#1001')
    expect(getGuestOrder).not.toHaveBeenCalled()
    page.unmount()
  })
  it('preserves restored details when the query changes on the same mounted page', async () => {
    browserGuestOrderSession().saveReceipt(receipt)
    browserGuestOrderSession().saveOrder(input, order)
    const page = render(TrackPage)
    await flushPromises()
    await useRouter().push('/orders/track?orderNumber=1001')
    await flushPromises()
    expect(page.text()).toContain('#1001')
    expect(page.text()).toContain('Paid')
    expect(getGuestOrder).not.toHaveBeenCalled()
    await useRouter().push('/orders/track?orderNumber=1002')
    await flushPromises()
    expect(page.find('form').exists()).toBe(true)
    await useRouter().back()
    await vi.waitFor(() => expect(useRouter().currentRoute.value.query.orderNumber).toBe('1001'))
    await flushPromises()
    expect(page.text()).toContain('Paid')
    page.unmount()
  })
  it('restores the completion page after reload and links only to local order details', async () => {
    browserGuestOrderSession().saveReceipt(receipt)
    const page = render(CheckoutComplete)
    await flushPromises()
    expect(page.text()).toContain('#1001')
    expect(page.find('a[href="/orders/track"]').exists()).toBe(true)
    expect(page.html()).not.toContain(input.email)
    page.unmount()
  })
})
