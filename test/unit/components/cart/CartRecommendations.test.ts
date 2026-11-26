// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CartRecommendations from '~~/components/cart/CartRecommendations.vue'
import type { ProductCard } from '~~/types/product'

const products: ProductCard[] = [
  {
    id: 'prod-1',
    slug: 'long-title-gloves',
    title: 'OZERO Mens Running & Cycling Gloves, Lightweight Fleece-Lined Touchscreen Winter Gloves',
    price: 14.99,
    currency: 'USD',
    image: '/gloves.jpg',
    available: true,
  },
  {
    id: 'prod-2',
    slug: 'short-title-sleeves',
    title: 'OZERO Knee Sleeves',
    price: 16.99,
    currency: 'USD',
    image: '/sleeves.jpg',
    available: true,
  },
]

describe('CartRecommendations', () => {
  it('uses a flex-column card with bottom-pinned Add buttons and emits add on click', async () => {
    const wrapper = mount(CartRecommendations, {
      props: { products },
      global: {
        stubs: {
          ProductCard: {
            props: ['product'],
            template: '<article data-test="product-card">{{ product.title }}</article>',
          },
          UButton: {
            props: ['to'],
            emits: ['click'],
            template: '<button type="button" @click="$emit(\'click\')"><slot /></button>',
          },
        },
      },
    })

    const cards = wrapper.findAll('[data-test="product-card"]')
    expect(cards).toHaveLength(2)

    const cardWrappers = cards.map(card => card.element.parentElement!)
    for (const cardWrapper of cardWrappers) {
      expect(cardWrapper.classList.contains('flex')).toBe(true)
      expect(cardWrapper.classList.contains('flex-col')).toBe(true)
      expect(cardWrapper.classList.contains('gap-3')).toBe(true)
      const addButton = cardWrapper.querySelector('button')
      expect(addButton?.classList.contains('mt-auto')).toBe(true)
    }

    const addButtons = wrapper.findAll('button').filter(btn => btn.classes().includes('mt-auto'))
    expect(addButtons).toHaveLength(2)
    await addButtons[1]!.trigger('click')
    expect(wrapper.emitted('add')?.[0]).toEqual([products[1]])
  })
})
