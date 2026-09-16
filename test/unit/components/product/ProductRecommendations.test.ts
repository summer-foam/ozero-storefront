// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ProductRecommendations from '~~/components/product/ProductRecommendations.vue'
import type { ProductRecommendationsController } from '~~/composables/useProductRecommendations'
import type { ProductCard } from '~~/types/product'

const product: ProductCard = { id: 'p1', slug: 'glove', title: 'Glove', image: '/g.jpg', price: 20, currency: 'USD', available: true }
const controller = { items: [{ product }], openOptions: vi.fn(), closeOptions: vi.fn(), retry: vi.fn(), add: vi.fn() } as unknown as ProductRecommendationsController

describe('ProductRecommendations', () => {
  it('renders a native horizontal 4:5 snap rail with mobile and desktop card widths', () => {
    const wrapper = mount(ProductRecommendations, {
      props: { products: [product], controller, title: 'You may also like' },
      global: { stubs: { ProductRecommendationCard: { template: '<article />' }, UIcon: true } },
    })
    const rail = wrapper.get('[tabindex="0"]')
    expect(rail.classes()).toEqual(expect.arrayContaining(['overflow-x-auto', 'snap-x', 'gap-1']))
    expect(rail.get('article').classes()).toEqual(expect.arrayContaining(['w-[74%]', 'lg:w-[calc((100%_-_16px)/4.5)]']))
  })

  it('supports keyboard arrow navigation', async () => {
    const wrapper = mount(ProductRecommendations, {
      props: { products: [product], controller, title: 'You may also like' },
      global: { stubs: { ProductRecommendationCard: { template: '<article />' }, UIcon: true } },
    })
    const rail = wrapper.get('[tabindex="0"]')
    const scrollBy = vi.fn()
    Object.defineProperty(rail.element, 'clientWidth', { value: 1000 })
    Object.defineProperty(rail.element, 'scrollBy', { value: scrollBy })
    await rail.trigger('keydown', { key: 'ArrowRight' })
    expect(scrollBy).toHaveBeenCalledWith({ left: 800, behavior: 'smooth' })
  })
})
