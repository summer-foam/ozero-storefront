// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import ProductCard from '~~/components/product/ProductCard.vue'
import { useCartStore } from '~~/stores/cart'
import type { ProductCard as ProductCardModel } from '~~/types/product'

const product: ProductCardModel = {
  id: 'product-1',
  slug: 'winter-glove',
  title: 'Winter Glove',
  image: '/primary.jpg',
  hoverImage: '/alternate.jpg',
  price: 49,
  originalPrice: 69,
  currency: 'USD',
  available: true,
  quickAdd: { skuId: 'sku-1', variant: 'Default', maxQuantity: 3 },
}

const stubs = {
  NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
  NuxtLinkLocale: { props: ['to'], template: '<a :href="to"><slot /></a>' },
  NuxtImg: { props: ['src', 'alt'], template: '<img :src="src" :alt="alt" />' },
}

describe('ProductCard', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('renders the alternate hover image and adds a safe single SKU to the cart', async () => {
    const wrapper = mount(ProductCard, { props: { product }, global: { stubs } })

    expect(wrapper.findAll('img').map(image => image.attributes('src'))).toEqual(['/primary.jpg', '/alternate.jpg'])
    await wrapper.get('button[aria-label="Quick add Winter Glove to bag"]').trigger('click')

    expect(useCartStore().items).toEqual([expect.objectContaining({
      productId: 'product-1',
      skuId: 'sku-1',
      quantity: 1,
      maxQuantity: 3,
    })])
    expect(useCartStore().isOpen).toBe(true)
  })

  it('sends products that require options to the product detail page', () => {
    const wrapper = mount(ProductCard, {
      props: { product: { ...product, quickAdd: undefined } },
      global: { stubs },
    })

    expect(wrapper.get('[data-card-action]').text()).toBe('CHOOSE OPTIONS')
    expect(wrapper.get('[data-card-action]').attributes('href')).toBe('/product/winter-glove')
  })

  it('renders a non-interactive sold-out action for unavailable products', () => {
    const wrapper = mount(ProductCard, {
      props: { product: { ...product, available: false, quickAdd: undefined } },
      global: { stubs },
    })

    expect(wrapper.get('[data-card-action]').text()).toBe('SOLD OUT')
    expect(wrapper.find('[data-card-action][href]').exists()).toBe(false)
  })
})
