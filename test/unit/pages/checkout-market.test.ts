// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import CheckoutPage from '~~/app/pages/checkout.vue'

const checkoutMarketMocks = vi.hoisted(() => ({
  checkoutEnabled: { value: false },
  useCheckout: vi.fn(),
  hydrate: vi.fn(),
}))

mockNuxtImport('useStorefrontMarket', () => () => ({
  checkoutEnabled: ref(checkoutMarketMocks.checkoutEnabled.value),
}))
mockNuxtImport('useCheckout', () => checkoutMarketMocks.useCheckout)
mockNuxtImport('useCartStore', () => () => ({
  items: [],
  hydrate: checkoutMarketMocks.hydrate,
}))

describe('checkout market gate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    checkoutMarketMocks.checkoutEnabled.value = false
  })

  it('renders the unavailable state without initializing checkout or cart requests', () => {
    const wrapper = mount(CheckoutPage, {
      global: {
        stubs: {
          NuxtLayout: { template: '<main><slot /></main>' },
          EmptyState: {
            props: ['title', 'description'],
            template: '<section><h1>{{ title }}</h1><p>{{ description }}</p><slot name="action" /></section>',
          },
          UButton: { template: '<button><slot /></button>' },
        },
      },
    })

    expect(wrapper.text()).toContain('Checkout is not available in Japan yet')
    expect(checkoutMarketMocks.useCheckout).not.toHaveBeenCalled()
    expect(checkoutMarketMocks.hydrate).not.toHaveBeenCalled()
  })
})
