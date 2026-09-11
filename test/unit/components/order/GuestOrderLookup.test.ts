// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import GuestOrderLookup from '~~/components/order/GuestOrderLookup.vue'
import type { GuestOrder } from '~~/types/guest-order'

const stubs = { UButton: { props: ['disabled', 'loading', 'type'], template: '<button :type="type" :disabled="disabled || loading"><slot /></button>' }, NuxtImg: true, OrderDetailSkeleton: true }
const mountForm = (props = {}) => mount(GuestOrderLookup, { props: { initialOrderNumber: '#1001', pending: false, errorCode: '' as const, order: null, ...props }, global: { stubs } })

describe('guest order form and summary', () => {
  it('requires an email and emits credentials only on submission', async () => {
    const view = mountForm()
    expect(view.emitted('lookup')).toBeUndefined()
    await view.get('form').trigger('submit')
    expect(view.emitted('lookup')).toBeUndefined()
    expect(view.get('#track-order-email').attributes('aria-invalid')).toBe('true')
    await view.get('#track-order-email').setValue('shopper@example.com')
    await view.get('form').trigger('submit')
    expect(view.emitted('lookup')?.[0]?.[0]).toEqual({ orderNumber: '#1001', email: 'shopper@example.com' })
    expect(view.text()).toContain('60 days')
  })
  it('clears results on edits and resets the email when changing the order route', async () => {
    const view = mountForm()
    await view.get('#track-order-email').setValue('shopper@example.com')
    expect(view.emitted('clear')).toBeDefined()
    await view.setProps({ initialOrderNumber: '#1002' })
    expect((view.get('#track-order-email').element as HTMLInputElement).value).toBe('')
    expect((view.get('#track-order-number').element as HTMLInputElement).value).toBe('#1002')
  })
  it('prevents double submissions while loading and shows a retryable lookup error', async () => {
    const view = mountForm({ pending: true })
    await view.get('form').trigger('submit')
    expect(view.emitted('lookup')).toBeUndefined()
    await view.setProps({ pending: false, errorCode: 'notFound' })
    expect(view.get('[role="alert"]').text()).toContain('could not find')
  })
  it('renders read-only statuses and all shipments with safe external links and currency', () => {
    const order: GuestOrder = { number: '#1001', createdAt: '2026-09-01T00:00:00Z', cancelledAt: null, paymentStatus: 'paid', fulfillmentStatus: 'partially_fulfilled', currency: 'JPY', taxesIncluded: true,
      totals: { subtotal: '4000', discount: '0', shipping: '500', tax: '450', total: '4500' },
      items: [{ id: 'line1', title: 'Gloves', variant: 'Small', quantity: 2, currentQuantity: 2, unitPrice: '2000', image: '' }],
      shipments: [{ id: 'shipment1', status: 'in_transit', createdAt: '2026-09-02T00:00:00Z', estimatedDeliveryAt: null, tracking: [{ number: 'TRACK1', company: 'DHL', url: 'https://tracking.example/1' }] }, { id: 'shipment2', status: 'delivered', createdAt: '2026-09-03T00:00:00Z', estimatedDeliveryAt: null, tracking: [] }],
    }
    const view = mountForm({ order })
    expect(view.text()).toContain('4,500')
    expect(view.text()).toContain('Partially fulfilled')
    expect(view.text()).toContain('Delivered')
    expect(view.get('a[href="https://tracking.example/1"]').attributes('rel')).toContain('noreferrer')
    expect(view.findAll('button')).toHaveLength(1)
    expect(view.text()).not.toContain('Confirm receipt')
    expect(view.text()).not.toContain('Continue payment')
  })
})
