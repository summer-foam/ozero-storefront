// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import SearchDiscovery from '~~/components/search/SearchDiscovery.vue'
import type { SearchDiscovery as SearchDiscoveryData } from '~~/types/search'

const discovery: SearchDiscoveryData = {
  words: ['winter gloves', 'thermal socks'],
  products: [{
    id: '1',
    slug: 'trail-gloves',
    title: 'Trail Gloves',
    image: '/trail-gloves.jpg',
    price: 39,
    currency: 'USD',
    available: true,
  }],
}

const ProductCardStub = defineComponent({
  name: 'ProductCardStub',
  props: ['product'],
  emits: ['click'],
  template: '<button type="button" data-product-card="true" @click="$emit(\'click\')">{{ product.title }}</button>',
})

function mountDiscovery(props: Partial<InstanceType<typeof SearchDiscovery>['$props']> = {}) {
  return mount(SearchDiscovery, {
    props: {
      data: discovery,
      pending: false,
      error: '',
      compact: false,
      ...props,
    },
    global: {
      stubs: {
        ProductCard: ProductCardStub,
        ProductCardSkeleton: {
          template: '<div data-product-skeleton="true" />',
        },
        UButton: {
          props: ['label'],
          template: '<button v-bind="$attrs" type="button"><slot />{{ label }}</button>',
        },
        UIcon: {
          template: '<span />',
        },
      },
    },
  })
}

describe('SearchDiscovery', () => {
  it('shows popular terms and recommended products, selecting a term', async () => {
    const wrapper = mountDiscovery()

    expect(wrapper.text()).toContain('Popular searches')
    expect(wrapper.text()).toContain('winter gloves')
    expect(wrapper.text()).toContain('Recommended for you')
    expect(wrapper.text()).toContain('Trail Gloves')

    await wrapper.get('[data-search-word="winter gloves"]').trigger('click')

    expect(wrapper.emitted('select')).toEqual([['winter gloves']])
  })

  it('shows compact discovery skeletons while loading', () => {
    const wrapper = mountDiscovery({ compact: true, pending: true })
    const skeletons = wrapper.findAll('[data-product-skeleton="true"]')

    expect(skeletons).toHaveLength(4)
    expect(skeletons.every(skeleton => skeleton.classes().includes('search-discovery-card--compact'))).toBe(true)
    expect(wrapper.get('[data-search-recommendations]').classes()).toEqual(expect.arrayContaining([
      'mt-3',
      'gap-x-3',
      'gap-y-4',
    ]))
  })

  it('applies the height-capped card treatment only to compact recommendations', () => {
    const compactWrapper = mountDiscovery({ compact: true })

    expect(compactWrapper.get('[data-product-card="true"]').classes()).toContain('search-discovery-card--compact')

    const wideWrapper = mountDiscovery({ compact: false })
    expect(wideWrapper.get('[data-product-card="true"]').classes()).not.toContain('search-discovery-card--compact')
    expect(wideWrapper.get('[data-search-recommendations]').classes()).toEqual(expect.arrayContaining([
      'mt-4',
      'gap-x-4',
      'gap-y-7',
      'sm:grid-cols-3',
      'lg:grid-cols-4',
    ]))
  })

  it('emits navigation when a recommended product is followed', async () => {
    const wrapper = mountDiscovery({ compact: true })

    await wrapper.get('[data-product-card="true"]').trigger('click')

    expect(wrapper.emitted('navigate')).toEqual([[]])
  })

  it('caps wide discovery at eight recommended products', () => {
    const products = Array.from({ length: 10 }, (_, index) => ({
      ...discovery.products[0]!,
      id: String(index + 1),
      slug: `trail-gloves-${index + 1}`,
      title: `Trail Gloves ${index + 1}`,
    }))

    const wrapper = mountDiscovery({ data: { ...discovery, products }, compact: false })

    expect(wrapper.findAll('[data-product-card="true"]')).toHaveLength(8)
  })

  it('uses slug and index render keys when recommended products have no id', () => {
    const products = [
      { ...discovery.products[0]!, id: '', slug: 'slug-fallback' },
      { ...discovery.products[0]!, id: '', slug: '', title: 'Index fallback' },
    ]

    const wrapper = mountDiscovery({ data: { ...discovery, products } })
    const cards = wrapper.findAllComponents(ProductCardStub)

    expect(cards.map(card => card.vm.$.vnode.key)).toEqual(['slug-fallback', 1])
  })

  it('shows an inline error and emits retry', async () => {
    const wrapper = mountDiscovery({ error: 'Unavailable' })

    expect(wrapper.text()).toContain('Unavailable')
    await wrapper.findAll('button').find(button => button.text() === 'Retry')!.trigger('click')

    expect(wrapper.emitted('retry')).toEqual([[]])
  })
})
