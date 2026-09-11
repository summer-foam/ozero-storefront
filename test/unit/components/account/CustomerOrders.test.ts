// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CustomerOrderView from '~~/components/account/CustomerOrderView.vue'
import CustomerOrderList from '~~/components/account/CustomerOrderList.vue'
import CustomerRequestList from '~~/components/account/CustomerRequestList.vue'
import type { CustomerOrder, OrderAction, OrderRequest } from '~~/types/customer-order'

const actions = ['cancel', 'change_address', 'return', 'refund', 'exchange', 'confirm_receipt'] as const
function order(): CustomerOrder {
  return { id: 'gid://shopify/Order/1', number: '#1001', createdAt: '2026-09-01T10:00:00Z', currency: 'JPY', paymentStatus: 'PAID', fulfillmentStatus: 'FULFILLED', total: 4200, cancelledAt: null, paymentUrl: null, statusPageUrl: null, shippingAddress: null,
    lines: [{ id: 'gid://shopify/LineItem/1', title: 'Winter gloves', variantTitle: 'Small', quantity: 2, refundableQuantity: 2, price: 2100, image: '', productId: 'gid://shopify/Product/1', variantId: 'gid://shopify/ProductVariant/1' }],
    fulfillments: [{ id: 'gid://shopify/Fulfillment/1', status: 'SUCCESS', createdAt: '2026-09-02T10:00:00Z', estimatedDeliveryAt: null, tracking: [{ company: 'DHL', number: 'TRACK123', url: 'https://tracking.test/123' }], lines: [{ lineItemId: 'gid://shopify/LineItem/1', quantity: 2 }], receivedAt: null }], returns: [], refunds: [], requests: [],
    actions: Object.fromEntries(actions.map(action => [action, { eligible: true, mode: action === 'confirm_receipt' ? 'declaration' : 'review', reason: 'Merchant review required.' }])) as CustomerOrder['actions'],
  }
}
const stubs = {
  UButton: { props: ['disabled', 'loading', 'to', 'href'], template: '<a v-if="to || href" :href="to || href"><slot /></a><button v-else :disabled="disabled || loading"><slot /></button>' },
  UAlert: { props: ['title'], template: '<div role="alert">{{title}}</div>' },
  NuxtImg: true,
}
const options = { global: { stubs, mocks: { $t: (key: string) => key } } }
const view = (value = order()) => mount(CustomerOrderView, { ...options, props: { order: value } })

describe('customer order actions', () => {
  it('blocks actions that became ineligible while a form was open', async () => {
    const wrapper = view()
    await wrapper.get('[data-action="cancel"]').trigger('click')
    const changed = order(); changed.actions.cancel.eligible = false
    await wrapper.setProps({ order: changed })
    const form = wrapper.find('[data-test="order-action-form"]')
    if (form.exists()) await form.trigger('submit')
    expect(wrapper.emitted('action')).toBeUndefined()
  })
  it('rejects over-requested quantity and reuses an intent ID on retry', async () => {
    const wrapper = view()
    await wrapper.get('[data-action="refund"]').trigger('click')
    await wrapper.get('[data-test="line-quantity"]').setValue(3)
    await wrapper.get('[data-test="order-action-form"]').trigger('submit')
    expect(wrapper.emitted('action')).toBeUndefined()
    await wrapper.get('[data-test="line-quantity"]').setValue(1)
    await wrapper.get('[data-test="order-action-form"]').trigger('submit')
    await wrapper.get('[data-test="order-action-form"]').trigger('submit')
    const events = wrapper.emitted('action')!
    expect(events[0]![0]).toMatchObject({ action: 'refund', lines: [{ lineItemId: 'gid://shopify/LineItem/1', quantity: 1 }] })
    expect(events[1]![0]).toEqual(events[0]![0])
  })
  it('requires an available exchange variant and never exposes its opaque ID as option text', async () => {
    const wrapper = view()
    await wrapper.setProps({ exchangeOptions: { 'gid://shopify/LineItem/1': [{ id: 'gid://shopify/ProductVariant/2', title: 'Medium', available: true }, { id: 'gid://shopify/ProductVariant/3', title: 'Large', available: false }] } })
    await wrapper.get('[data-action="exchange"]').trigger('click')
    expect(wrapper.emitted('selectExchange')).toHaveLength(1)
    await wrapper.get('[data-test="line-quantity"]').setValue(1)
    await wrapper.get('[data-test="order-action-form"]').trigger('submit')
    expect(wrapper.emitted('action')).toBeUndefined()
    await wrapper.get('[data-test="exchange-variant"]').setValue('gid://shopify/ProductVariant/2')
    await wrapper.get('[data-test="order-action-form"]').trigger('submit')
    expect(wrapper.emitted('action')?.[0]?.[0]).toMatchObject({ action: 'exchange', lines: [{ quantity: 1, exchangeVariantId: 'gid://shopify/ProductVariant/2' }] })
    expect(wrapper.text()).not.toContain('gid://')
    expect(wrapper.get('option[value="gid://shopify/ProductVariant/3"]').attributes('disabled')).toBeDefined()
  })
  it('records only the selected parcel and disables busy submissions', async () => {
    const wrapper = view()
    await wrapper.get('[data-action="confirm_receipt"]').trigger('click')
    await wrapper.get('[data-test="receipt-parcel"]').setValue('gid://shopify/Fulfillment/1')
    await wrapper.setProps({ busy: true })
    await wrapper.get('[data-test="order-action-form"]').trigger('submit')
    expect(wrapper.emitted('action')).toBeUndefined()
    await wrapper.setProps({ busy: false })
    await wrapper.get('[data-test="order-action-form"]').trigger('submit')
    expect(wrapper.emitted('action')?.[0]?.[0]).toMatchObject({ action: 'confirm_receipt', fulfillmentId: 'gid://shopify/Fulfillment/1' })
  })
  it('submits an independent order address snapshot through the address form', async () => {
    const value = order()
    value.shippingAddress = { firstName: 'Jane', lastName: 'Doe', company: '', address1: '1 Main Street', address2: '', city: 'Tokyo', provinceCode: 'JP-13', countryCode: 'JP', zip: '100-0001', phone: '', isDefault: false }
    const wrapper = view(value)
    await wrapper.get('[data-action="change_address"]').trigger('click')
    await wrapper.get('#order-address-address1').setValue('2 Main Street')
    await wrapper.get('form.address-form').trigger('submit')
    expect(wrapper.emitted('action')?.[0]?.[0]).toMatchObject({ action: 'change_address', shippingAddress: { address1: '2 Main Street', isDefault: false } })
    expect(value.shippingAddress.address1).toBe('1 Main Street')
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false)
  })
})

describe('customer order history', () => {
  it('renders separate official status and payment links supplied by the server', () => {
    const value = order()
    value.paymentStatus = 'PENDING'
    value.statusPageUrl = 'https://shop.example.com/orders/status/1'
    value.paymentUrl = 'https://checkout.example.net/pay/1'
    const wrapper = view(value)
    expect(wrapper.get('[data-test="shopify-order-status"]').attributes('href')).toBe(value.statusPageUrl)
    expect(wrapper.get('[data-test="shopify-payment"]').attributes('href')).toBe(value.paymentUrl)
    expect(wrapper.get('[data-test="shopify-order-status"]').attributes('rel')).toContain('noreferrer')
  })
  it('uses original currency and encodes opaque order IDs in internal links', () => {
    const wrapper = mount(CustomerOrderList, { ...options, props: { result: { orders: [order()], pageInfo: { hasNextPage: false, endCursor: null } } } })
    expect(wrapper.get('a').attributes('href')).toContain('/account/orders/gid%3A%2F%2Fshopify%2FOrder%2F1')
    expect(wrapper.text()).toContain('4,200')
    expect(wrapper.text()).not.toContain('$4,200')
  })
  it('exposes pagination only while more pages exist', async () => {
    const wrapper = mount(CustomerOrderList, { ...options, props: { result: { orders: [order()], pageInfo: { hasNextPage: true, endCursor: 'next' } } } })
    await wrapper.get('[data-test="more-orders"]').trigger('click')
    expect(wrapper.emitted('more')).toHaveLength(1)
    await wrapper.setProps({ result: { orders: [order()], pageInfo: { hasNextPage: false, endCursor: null } } })
    expect(wrapper.find('[data-test="more-orders"]').exists()).toBe(false)
  })
  it('renders actual request state and dates without exposing merchant URLs', () => {
    const request: OrderRequest = { id: 'request-123', orderId: order().id, action: 'refund' as OrderAction, status: 'uncertain', payload: { action: 'refund', requestId: 'request-123' }, createdAt: '2026-09-02T10:00:00Z', updatedAt: '2026-09-03T10:00:00Z', adminUrl: 'https://admin.shopify.com/store/private/orders/1' }
    const wrapper = mount(CustomerRequestList, { ...options, props: { requests: [request] } })
    expect(wrapper.text()).toContain('account.portal.status_uncertain')
    expect(wrapper.findAll('time').map(item => item.attributes('datetime'))).toEqual([request.createdAt, request.updatedAt])
    expect(wrapper.html()).not.toContain('admin.shopify.com')
  })
})
