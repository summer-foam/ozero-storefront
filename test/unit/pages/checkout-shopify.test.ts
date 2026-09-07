// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CheckoutPage from '~~/app/pages/checkout.vue'
import { markRaw, ref } from 'vue'

type CheckoutPageMock = {
  prepareShopifyCheckout: ReturnType<typeof vi.fn>
}

const pageMocks = vi.hoisted(() => ({
  checkoutEnabled: { value: true },
  checkout: undefined as CheckoutPageMock | undefined,
  navigateTo: vi.fn(),
}))

mockNuxtImport('useStorefrontMarket', () => () => ({
  checkoutEnabled: pageMocks.checkoutEnabled,
}))
mockNuxtImport('useCheckout', () => () => pageMocks.checkout)
mockNuxtImport('useCartStore', () => () => ({
  items: [{ id: 'line-1', skuId: 'variant-1', title: 'Winter Glove', quantity: 1, price: 40, currency: 'USD', image: '', variant: 'Black / M' }],
  hydrate: vi.fn(),
}))
mockNuxtImport('useLocalePath', () => () => (path: string) => path)
mockNuxtImport('navigateTo', () => pageMocks.navigateTo)

describe('Shopify checkout bridge page', () => {
  beforeEach(() => {
    pageMocks.checkoutEnabled.value = true
    pageMocks.navigateTo.mockReset()
    pageMocks.checkout = markRaw({
      isShopifyBridge: true,
      steps: [
        { id: 'contact', label: 'Contact' },
        { id: 'shipping', label: 'Shipping' },
        { id: 'review', label: 'Review' },
      ],
      currentStep: ref('review'),
      contact: { email: 'shopper@example.com', acceptsMarketing: false },
      address: {
        country: 'United States', firstName: 'Alex', lastName: 'Taylor', address1: '120 Main St',
        address2: '', city: 'Denver', state: 'CO', zipCode: '80202', phone: '+14155550100',
      },
      errors: ref({ contact: {}, address: {}, payment: {} }),
      shippingMethods: ref([]),
      selectedShippingMethodId: ref(''),
      paymentProvider: ref(null),
      orderDraft: ref(null),
      sdkStatus: ref({ stripeReady: false, paypalReady: false }),
      expressLoading: ref(null),
      submitting: ref(false),
      checkoutError: ref(''),
      summary: ref({ subtotal: 40, discount: 0, shipping: 0, tax: 0, total: 40, currency: 'USD' }),
      setStep: vi.fn(),
      goToNextStep: vi.fn(),
      goToPreviousStep: vi.fn(),
      loadShippingMethods: vi.fn(),
      prepareShopifyCheckout: vi.fn().mockResolvedValue({ checkoutUrl: 'https://shopify.test/checkouts/1' }),
      startExpressCheckout: vi.fn(),
      selectShippingMethod: vi.fn(),
      selectPaymentProvider: vi.fn(),
    })
  })

  it('hides direct payment actions and redirects after preparing the Shopify cart', async () => {
    const wrapper = mount(CheckoutPage, {
      global: {
        stubs: {
          NuxtLayout: { template: '<main><slot /></main>' },
          CheckoutStepper: { template: '<nav />' },
          CheckoutContactForm: { template: '<section />' },
          CheckoutShippingForm: { template: '<section />' },
          CheckoutPaymentMethod: { template: '<section />' },
          CheckoutReviewPanel: { template: '<section />' },
          CheckoutSummary: {
            props: ['showExpressActions'],
            emits: ['checkout', 'express'],
            template: '<aside><span v-if="showExpressActions">Stripe Express</span><button data-test="checkout" @click="$emit(\'checkout\')">Checkout</button></aside>',
          },
          UButton: {
            emits: ['click'],
            template: '<button @click="$emit(\'click\')"><slot /></button>',
          },
          UAlert: { template: '<div><slot /></div>' },
        },
      },
    })

    expect(wrapper.text()).not.toContain('Stripe Express')
    const continueButton = wrapper.findAll('button').find(button => button.text() === 'Place order')
    await continueButton!.trigger('click')
    expect(pageMocks.checkout.prepareShopifyCheckout).toHaveBeenCalledOnce()
    expect(pageMocks.navigateTo).toHaveBeenCalledWith('https://shopify.test/checkouts/1', { external: true })
  })
})
