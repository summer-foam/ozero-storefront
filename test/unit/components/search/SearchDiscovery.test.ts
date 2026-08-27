// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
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
        ProductCard: {
          props: ['product'],
          template: '<article>{{ product.title }}</article>',
        },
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

    expect(wrapper.findAll('[data-product-skeleton="true"]')).toHaveLength(4)
  })

  it('shows an inline error and emits retry', async () => {
    const wrapper = mountDiscovery({ error: 'Unavailable' })

    expect(wrapper.text()).toContain('Unavailable')
    await wrapper.findAll('button').find(button => button.text() === 'Retry')!.trigger('click')

    expect(wrapper.emitted('retry')).toEqual([[]])
  })
})
