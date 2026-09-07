// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SuccessPage from '~~/app/pages/payment/success.vue'
import FailedPage from '~~/app/pages/payment/failed.vue'

const paymentPageMocks = vi.hoisted(() => ({
  getPaymentStatus: vi.fn(),
  getOrderDetail: vi.fn(),
}))

mockNuxtImport('getPaymentStatus', () => paymentPageMocks.getPaymentStatus)
mockNuxtImport('getOrderDetail', () => paymentPageMocks.getOrderDetail)

const stubs = {
  NuxtImg: {
    props: ['src', 'alt'],
    template: '<img :src="src" :alt="alt" />',
  },
  NuxtLink: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  NuxtLinkLocale: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  RouterLink: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  UButton: {
    props: ['to', 'loading', 'icon'],
    template: '<a v-if="to" :href="to"><slot /></a><button v-else type="button"><slot /></button>',
  },
  UIcon: {
    props: ['name'],
    template: '<i :data-icon="name" />',
  },
}

describe('payment result pages', () => {
  beforeEach(async () => {
    vi.useRealTimers()
    vi.clearAllMocks()
    await clearNuxtData()
  })

  it('renders successful payment confirmation with status polling and order details', async () => {
    paymentPageMocks.getPaymentStatus.mockResolvedValue({
      provider: 'stripe',
      paymentId: 'pi_123',
      status: 'succeeded',
      orderNumber: 'OE26070101',
      email: 'shopper@example.com',
      currency: 'USD',
      mock: true,
    })
    paymentPageMocks.getOrderDetail.mockResolvedValue({
      orderNumber: 'OE26070101',
      email: 'shopper@example.com',
      status: 'Payment Received',
      statusCode: 1,
      paymentType: 'Stripe',
      shippingMethod: 'Free Shipping | 0',
      currency: 'USD',
      currencySign: '$',
      totals: { subtotal: 128, discount: 0, shipping: 0, paymentFee: 0, total: 128 },
      shippingAddress: {
        country: 'United States',
        firstName: 'Ada',
        lastName: 'Lovelace',
        address1: '1 Main Street',
        address2: '',
        city: 'Denver',
        state: 'CO',
        zipCode: '80202',
        phone: '',
      },
      items: [
        {
          id: 'line-1',
          productId: 'product-1',
          skuId: 'sku-1',
          title: 'OZERO Thermal Glove',
          variant: 'Black / M',
          image: '/glove.jpg',
          quantity: 1,
          price: 128,
          lineTotal: 128,
          currency: 'USD',
        },
      ],
    })
    await useRouter().push({
      path: '/payment/success',
      query: {
        order: 'OE26070101',
        provider: 'stripe',
        paymentId: 'pi_123',
        email: 'shopper@example.com',
      },
    })

    const wrapper = mount(SuccessPage, { global: { stubs } })
    await flushPromises()

    expect(paymentPageMocks.getPaymentStatus).toHaveBeenCalledWith({
      provider: 'stripe',
      paymentId: 'pi_123',
      orderNumber: 'OE26070101',
    })
    expect(paymentPageMocks.getOrderDetail).toHaveBeenCalledWith({
      orderNumber: 'OE26070101',
      email: 'shopper@example.com',
    })
    expect(wrapper.text()).toContain('Payment confirmed')
    expect(wrapper.text()).toContain('Order OE26070101')
    expect(wrapper.text()).toContain('Order details')
    expect(wrapper.text()).toContain('OZERO Thermal Glove')
    expect(wrapper.text()).toContain('Track your order')
  })

  it('renders failed payment reason, retry, cart review, and support actions', async () => {
    await useRouter().push({
      path: '/payment/failed',
      query: {
        order: 'OE26070101',
        reason: 'INSTRUMENT_DECLINED',
      },
    })

    const wrapper = mount(FailedPage, { global: { stubs } })

    expect(wrapper.text()).toContain('Payment method was declined')
    expect(wrapper.text()).toContain('Your bank or payment provider did not approve this payment method.')
    expect(wrapper.text()).toContain('Return to checkout')
    expect(wrapper.text()).toContain('Review cart')
    expect(wrapper.text()).toContain('Contact customer care')
    expect(wrapper.text()).toContain('Order OE26070101')
    expect(wrapper.html()).toContain('/contact#contact-form')
  })
})
