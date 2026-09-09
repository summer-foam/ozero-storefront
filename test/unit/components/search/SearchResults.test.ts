// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SearchResults from '~~/components/search/SearchResults.vue'
import type { ProductCard } from '~~/types/product'

const products: ProductCard[] = [{
  id: 'winter-glove',
  slug: 'winter-glove',
  title: 'Winter Glove',
  image: '/winter-glove.jpg',
  price: 39,
  currency: 'USD',
  available: true,
}]

function mountResults(props: Partial<InstanceType<typeof SearchResults>['$props']> = {}) {
  return mount(SearchResults, {
    props: {
      keyword: 'winter',
      products: [],
      totalCount: 0,
      pending: false,
      initialError: '',
      appendError: '',
      hasMore: false,
      ...props,
    },
    slots: {
      discovery: '<p data-discovery-slot="true">Recommended searches</p>',
    },
    global: {
      stubs: {
        CollectionGrid: {
          props: ['products', 'loading', 'columns'],
          template: `
            <div data-collection-grid="true" :data-columns="columns">
              <article v-for="product in products" :key="product.id">{{ product.title }}</article>
              <div v-if="loading" data-product-skeleton="true" />
            </div>
          `,
        },
        ErrorState: {
          props: ['title', 'description'],
          template: '<section data-error-state="true"><p>{{ title }}</p><p>{{ description }}</p><slot name="actions" /></section>',
        },
        EmptyState: {
          props: ['title'],
          template: '<section data-empty-state="true"><p>{{ title }}</p><slot /><slot name="action" /></section>',
        },
        UButton: {
          props: ['label'],
          template: '<button type="button" v-bind="$attrs"><slot />{{ label }}</button>',
        },
      },
    },
  })
}

describe('SearchResults', () => {
  it('shows an accessible loading state with product skeletons before initial results arrive', () => {
    const wrapper = mountResults({ pending: true })

    expect(wrapper.get('[role="status"]').text()).toContain('Loading search results')
    expect(wrapper.find('[data-product-skeleton="true"]').exists()).toBe(true)
  })

  it('renders the result count and emits Load More when another page exists', async () => {
    const wrapper = mountResults({ products, totalCount: 2, hasMore: true })

    expect(wrapper.get('[role="status"]').text()).toContain('2 results')
    expect(wrapper.text()).toContain('Loaded 1 of 2 products')
    expect(wrapper.get('[data-collection-grid="true"]').text()).toContain('Winter Glove')
    expect(wrapper.get('button').text()).toBe('Load more')
    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('loadMore')).toEqual([[]])
  })

  it('renders product results in an explicit four-column grid', () => {
    const wrapper = mountResults({ products, totalCount: 1 })

    expect(wrapper.get('[data-collection-grid="true"]').attributes('data-columns')).toBe('4')
  })

  it('announces append loading without implying existing results disappeared', () => {
    const wrapper = mountResults({ products, totalCount: 2, pending: true, hasMore: true })

    expect(wrapper.get('[role="status"]').text()).toContain('Loading more search results')
  })

  it('shows the named discovery slot for a successful empty search', () => {
    const wrapper = mountResults()

    expect(wrapper.get('[data-empty-state="true"]').text()).toContain('No results for “winter”')
    expect(wrapper.find('[data-discovery-slot="true"]').exists()).toBe(true)
  })

  it('shows an initial failure locally and emits retry', async () => {
    const wrapper = mountResults({ initialError: 'Search service unavailable' })

    expect(wrapper.get('[data-error-state="true"]').text()).toContain('Search service unavailable')
    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('retry')).toEqual([[]])
  })

  it('keeps the product grid visible and emits retry after an append failure', async () => {
    const wrapper = mountResults({ products, totalCount: 2, appendError: 'Page two unavailable' })

    expect(wrapper.get('[data-collection-grid="true"]').text()).toContain('Winter Glove')
    expect(wrapper.text()).toContain('Page two unavailable')
    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('retry')).toEqual([[]])
  })

  it('shows a retryable local failure instead of discovery when restoration fails without products', async () => {
    const wrapper = mountResults({ appendError: 'Page two unavailable' })

    expect(wrapper.text()).toContain('Page two unavailable')
    expect(wrapper.find('[data-empty-state="true"]').exists()).toBe(false)
    expect(wrapper.find('[data-discovery-slot="true"]').exists()).toBe(false)
    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('retry')).toEqual([[]])
  })
})
