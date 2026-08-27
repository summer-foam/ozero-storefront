// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import CollectionGrid from '~~/components/collection/CollectionGrid.vue'
import type { ProductCard } from '~~/types/product'

const ProductCardStub = defineComponent({
  name: 'ProductCardStub',
  props: ['product'],
  template: '<article>{{ product.title }}</article>',
})

const product: ProductCard = {
  id: '',
  slug: 'slug-fallback',
  title: 'Slug fallback',
  image: '/product.jpg',
  price: 39,
  currency: 'USD',
  available: true,
}

describe('CollectionGrid', () => {
  it('uses slug and index render keys when products have no id', () => {
    const wrapper = mount(CollectionGrid, {
      props: {
        products: [product, { ...product, slug: '', title: 'Index fallback' }],
      },
      global: {
        stubs: {
          ProductCard: ProductCardStub,
          ProductCardSkeleton: true,
        },
      },
    })

    const cards = wrapper.findAllComponents(ProductCardStub)
    expect(cards.map(card => card.vm.$.vnode.key)).toEqual(['slug-fallback', 1])
  })
})
