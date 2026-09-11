// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PaymentResultNotice from '~~/components/payment/PaymentResultNotice.vue'
import SuccessPage from '~~/app/pages/payment/success.vue'
import FailedPage from '~~/app/pages/payment/failed.vue'

const translations: Record<string, string> = {
  'commerce.paymentRetired.title': 'Check your order status with Shopify',
  'commerce.paymentRetired.description': 'Shopify confirms payment and sends your receipt.',
  'commerce.paymentRetired.orders': 'View your orders',
  'commerce.paymentRetired.signIn': 'Sign in',
  'commerce.paymentRetired.support': 'Contact support',
}

const stubs = {
  UButton: { props: ['to'], template: '<a :href="to"><slot /></a>' },
  UIcon: { props: ['name'], template: '<i :data-icon="name" />' },
}

function mountPage(component: typeof SuccessPage) {
  return mount(component, {
    global: {
      stubs,
      mocks: { $t: (key: string) => translations[key] ?? key },
    },
  })
}

describe('payment result pages', () => {
  it('renders one neutral, parameter-independent notice', async () => {
    const router = useRouter()
    await router.push('/payment/success?status=succeeded&order=FORGED&paymentId=pi_fake')
    const success = mountPage(SuccessPage)

    await router.push('/payment/failed?reason=INSTRUMENT_DECLINED&order=FORGED')
    const failed = mountPage(FailedPage)

    for (const wrapper of [success, failed]) {
      expect(wrapper.findComponent(PaymentResultNotice).exists()).toBe(true)
      expect(wrapper.text()).toContain('Check your order status with Shopify')
      expect(wrapper.text()).toContain('Shopify confirms payment and sends your receipt.')
      expect(wrapper.text()).not.toContain('FORGED')
      expect(wrapper.text().toLowerCase()).not.toContain('declined')
      expect(wrapper.html()).not.toContain('/checkout')
    }
  })
})
