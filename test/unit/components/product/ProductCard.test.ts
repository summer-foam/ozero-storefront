// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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
  NuxtImg: {
    props: ['src', 'alt', 'loading', 'decoding', 'sizes', 'width', 'height', 'format', 'quality'],
    template: '<img :src="src" :alt="alt" :loading="loading" :decoding="decoding" :sizes="sizes" :width="width" :height="height" :data-format="format" :data-quality="quality" />',
  },
}

describe('ProductCard', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }))
  })

  it('loads a responsive primary image lazily and defers the alternate image until hover intent', async () => {
    const wrapper = mount(ProductCard, { props: { product }, global: { stubs } })

    expect(wrapper.findAll('img').map(image => image.attributes('src'))).toEqual(['/primary.jpg'])
    expect(wrapper.get('img').attributes()).toMatchObject({
      loading: 'lazy',
      decoding: 'async',
      sizes: 'sm:100vw md:50vw lg:33vw xl:25vw 2xl:20vw',
      width: '900',
      height: '1200',
      'data-format': 'webp',
      'data-quality': '76',
    })

    await wrapper.get('article').trigger('pointerenter')
    expect(wrapper.findAll('img').map(image => image.attributes('src'))).toEqual(['/primary.jpg', '/alternate.jpg'])
  })

  it('adds a safe single SKU to the cart', async () => {
    const wrapper = mount(ProductCard, { props: { product }, global: { stubs } })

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
