// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import CartPage from '~~/app/pages/cart.vue'
import { useCartStore } from '~~/stores/cart'
import type { CartItem } from '~~/types/cart'

const item: CartItem = {
  id: 'line-1',
  productId: 'product-1',
  skuId: 'sku-1',
  title: 'Define Cropped Jacket *Nulu',
  quantity: 1,
  price: 128,
  image: '/jacket.jpg',
  variant: 'Citrus Sizzle Tone / 6',
  color: 'Citrus Sizzle Tone',
  size: '6',
  currency: 'USD',
}

function stubs() {
  return {
    CartCouponForm: { template: '<section />' },
    CartFreeShipBar: { template: '<section />' },
    CartReconNotice: { template: '<section />' },
    CartRecommendations: { template: '<section />' },
    EmptyState: {
      props: ['title', 'description'],
      template: '<section><h2>{{ title }}</h2><p>{{ description }}</p><slot name="action" /></section>',
    },
    NuxtImg: {
      props: ['src', 'alt'],
      template: '<img :src="src" :alt="alt" />',
    },
    NuxtLink: {
      props: ['to'],
      template: '<a><slot /></a>',
    },
    NuxtLinkLocale: {
      props: ['to'],
      template: '<a><slot /></a>',
    },
    RouterLink: {
      props: ['to'],
      template: '<a><slot /></a>',
    },
    SkeletonBlock: {
      props: ['class'],
      template: '<span data-test="skeleton-block" :class="$props.class" />',
    },
    UButton: {
      props: ['to', 'loading'],
      emits: ['click'],
      template: '<button type="button" @click="$emit(\'click\')"><slot /></button>',
    },
    UIcon: {
      props: ['name'],
      template: '<i :data-icon="name" />',
    },
  }
}

describe('cart page', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    useCartStore().clear()
  })

  it('renders the My Bag cart detail page with summary and saved items', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useCartStore()
    store.addItem(item)

    const wrapper = mount(CartPage, {
      global: { plugins: [pinia], stubs: stubs() },
    })
    await flushPromises()

    expect(wrapper.text()).not.toContain('Loading cart')
    expect(wrapper.text()).toContain('My Bag (1 Item)')
    expect(wrapper.text()).toContain('FREE standard shipping')
    expect(wrapper.text()).toContain('Define Cropped Jacket *Nulu')
    expect(wrapper.text()).toContain('Saved Items')
    expect(wrapper.text()).toContain('Sign in')
    expect(wrapper.text()).toContain('Summary')
    expect(wrapper.text()).toContain('PayPal')
  })

  it('shows a page skeleton while the first cart load is in progress', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useCartStore()
    store.addItem(item)

    const wrapper = mount(CartPage, {
      global: { plugins: [pinia], stubs: stubs() },
    })

    expect(wrapper.find('[role="status"]').text()).toContain('Loading cart')
    expect(wrapper.text()).not.toContain('Define Cropped Jacket *Nulu')
  })

  it('keeps the empty cart state and continue shopping action', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useCartStore().clear()

    const wrapper = mount(CartPage, {
      global: { plugins: [pinia], stubs: stubs() },
    })
    await flushPromises()

    expect(wrapper.text()).not.toContain('Loading cart')
    expect(wrapper.text()).toContain('Your cart is empty')
    expect(wrapper.text()).toContain('Continue shopping')
  })
})
