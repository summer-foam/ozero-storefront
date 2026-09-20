// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import GuestOrderLookup from '~~/components/order/GuestOrderLookup.vue'
import type { GuestOrder } from '~~/types/guest-order'

const TurnstileChallenge = defineComponent({
  name: 'TurnstileChallenge',
  props: ['siteKey', 'action', 'mode', 'resetKey'],
  emits: ['ready', 'verified', 'expired', 'error'],
  template: `<div data-turnstile>
    <button data-ready type="button" @click="$emit('ready')">Ready</button>
    <button data-verify type="button" @click="$emit('verified', \`guest-token-\${resetKey}\`)">Verify</button>
    <button data-expire type="button" @click="$emit('expired')">Expire</button>
    <button data-error type="button" @click="$emit('error', new Error('blocked'))">Error</button>
  </div>`,
})
const stubs = {
  UButton: { props: ['disabled', 'loading', 'type'], template: '<button :type="type" :disabled="disabled || loading"><slot /></button>' },
  NuxtImg: true,
  OrderDetailSkeleton: true,
  TurnstileChallenge,
}
const mountForm = (props = {}) => mount(GuestOrderLookup, { props: { initialOrderNumber: '#1001', pending: false, errorCode: '' as const, order: null, ...props }, global: { stubs } })

function setGuestCaptcha(provider: 'none' | 'turnstile') {
  const config = useRuntimeConfig().public as Record<string, unknown> & {
    guestOrderCaptchaProvider?: string
    turnstileManagedSiteKey?: string
  }
  config.guestOrderCaptchaProvider = provider
  config.turnstileManagedSiteKey = 'managed-guest-site-key'
}

beforeEach(() => setGuestCaptcha('none'))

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
    expect(view.find('[data-turnstile]').exists()).toBe(false)
    expect(view.text()).toContain('60 days')
  })
  it('renders the Managed guest lookup action and consumes one token per submission', async () => {
    setGuestCaptcha('turnstile')
    const view = mountForm()
    let challenge = view.getComponent(TurnstileChallenge)
    const submit = view.get('button[type="submit"]')

    expect(challenge.props()).toMatchObject({
      siteKey: 'managed-guest-site-key',
      action: 'guest_order_lookup',
      mode: 'managed',
      resetKey: 0,
    })
    expect(submit.attributes('disabled')).toBeDefined()
    expect(view.get('[role="status"]').text()).toContain('Loading verification')
    await view.get('[data-ready]').trigger('click')
    expect(view.get('[role="status"]').text()).toContain('Complete the verification challenge')
    await view.get('#track-order-email').setValue('shopper@example.com')
    expect(challenge.props('resetKey')).toBe(0)
    await view.get('form').trigger('submit')
    expect(view.emitted('lookup')).toBeUndefined()

    await view.get('[data-verify]').trigger('click')
    await nextTick()
    expect(view.get('[role="status"]').text()).toContain('Verification complete')
    expect(submit.attributes('disabled')).toBeUndefined()

    await view.get('[data-expire]').trigger('click')
    expect(submit.attributes('disabled')).toBeDefined()
    expect(view.get('[role="alert"]').text()).toContain('Verification expired')
    expect(view.find('[data-challenge-retry]').exists()).toBe(false)
    await view.get('form').trigger('submit')
    expect(view.emitted('lookup')).toBeUndefined()
    await view.get('[data-verify]').trigger('click')
    expect(view.find('[role="alert"]').exists()).toBe(false)
    expect(submit.attributes('disabled')).toBeUndefined()
    await view.get('form').trigger('submit')

    expect(view.emitted('lookup')?.[0]?.[0]).toEqual({
      orderNumber: '#1001',
      email: 'shopper@example.com',
      captchaToken: 'guest-token-0',
    })
    const previousChallenge = challenge
    challenge = view.getComponent(TurnstileChallenge)
    expect(challenge.element).not.toBe(previousChallenge.element)
    expect(challenge.props('resetKey')).toBe(1)
    expect(submit.attributes('disabled')).toBeDefined()

    previousChallenge.vm.$emit('verified', 'late-guest-token')
    await nextTick()
    expect(submit.attributes('disabled')).toBeDefined()

    await view.setProps({ errorCode: 'verification' })
    await view.get('form').trigger('submit')
    expect(view.emitted('lookup')).toHaveLength(1)

    await view.get('[data-verify]').trigger('click')
    await view.get('form').trigger('submit')
    expect(view.emitted('lookup')?.[1]?.[0]).toEqual({
      orderNumber: '#1001',
      email: 'shopper@example.com',
      captchaToken: 'guest-token-1',
    })
    challenge = view.getComponent(TurnstileChallenge)
    expect(challenge.props('resetKey')).toBe(2)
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

it('automatically submits checkout identity once and hides the manual inputs', async () => {
  const automaticInput = { orderNumber: '#1001', orderId: 'gid://shopify/Order/1', email: 'shopper@example.com' }
  const view = mountForm({ automaticInput })
  await nextTick()
  expect(view.find('form').exists()).toBe(false)
  expect(view.emitted('lookup')).toEqual([[automaticInput]])
  await view.setProps({ pending: true })
  await view.setProps({ pending: false, errorCode: 'unavailable' })
  expect(view.emitted('lookup')).toHaveLength(1)
  view.unmount()
})
it('waits for a fresh challenge before automatic lookup and never loops on errors', async () => {
  setGuestCaptcha('turnstile')
  const automaticInput = { orderNumber: '#1001', email: 'shopper@example.com' }
  const view = mountForm({ automaticInput })
  await nextTick()
  expect(view.emitted('lookup')).toBeUndefined()
  await view.get('[data-verify]').trigger('click')
  expect(view.emitted('lookup')?.[0]?.[0]).toEqual({ ...automaticInput, captchaToken: 'guest-token-0' })
  await view.setProps({ errorCode: 'unavailable' })
  await view.get('[data-verify]').trigger('click')
  expect(view.emitted('lookup')).toHaveLength(1)
  view.unmount()
})
