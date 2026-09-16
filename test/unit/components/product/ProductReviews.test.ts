// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ProductReviews from '~~/components/product/ProductReviews.vue'
import type { ProductReview, ProductReviewHighlights } from '~~/types/review'

const reviews: ProductReview[] = [
  {
    id: 'r1',
    productId: '101',
    title: 'Warm commute glove',
    body: 'Very comfortable. The fit is perfect.',
    author: 'Maya L.',
    country: 'US',
    verifiedBuyer: true,
    rating: 5,
    helpfulCount: 8,
    media: [{ url: '/review.jpg', type: 'image' }],
    createdAt: '2026-01-03T00:00:00Z',
  },
  {
    id: 'r2',
    productId: '101',
    title: 'Runs snug',
    body: 'Good grip, but they run small.',
    author: 'Ren K.',
    verifiedBuyer: false,
    rating: 3,
    helpfulCount: 1,
    media: [],
    createdAt: '2026-01-01T00:00:00Z',
  },
]

const highlights: ProductReviewHighlights = {
  summary: 'Customers most often mention comfort and grip.',
  generatedFromReviews: true,
  themes: ['comfort', 'grip'],
  fit: {
    label: 'True to size',
    value: 3,
    sampleSize: 2,
    smallCount: 1,
    trueCount: 1,
    largeCount: 0,
  },
}

const USelectStub = {
  name: 'USelect',
  props: ['modelValue', 'items', 'valueKey'],
  emits: ['update:modelValue'],
  template: `
    <select v-bind="$attrs" :value="modelValue" @change="$emit('update:modelValue', $event.target.value)">
      <option v-for="item in items" :key="item[valueKey]" :value="item[valueKey]">{{ item.label }}</option>
    </select>
  `,
}

function mountReviews(props = {}) {
  return mount(ProductReviews, {
    props: {
      rating: { average: 4.4, count: 2 },
      distribution: [
        { stars: 5, percentage: 50, count: 1 },
        { stars: 4, percentage: 0, count: 0 },
        { stars: 3, percentage: 50, count: 1 },
        { stars: 2, percentage: 0, count: 0 },
        { stars: 1, percentage: 0, count: 0 },
      ],
      reviews,
      highlights,
      totalCount: 2,
      hasMore: true,
      loading: false,
      loadingMore: false,
      error: null,
      ...props,
    },
    global: {
      stubs: {
        UIcon: {
          props: ['name'],
          template: '<span :data-icon="name" />',
        },
        EmptyState: {
          props: ['title', 'description'],
          template: '<div><p>{{ title }}</p><p>{{ description }}</p></div>',
        },
        USelect: USelectStub,
        USlideover: {
          name: 'USlideover',
          props: ['open', 'side', 'title'],
          emits: ['update:open'],
          template: '<aside v-if="open" data-test="slideover" :data-side="side"><slot name="body" /></aside>',
        },
      },
    },
  })
}

describe('ProductReviews', () => {
  it('allows a failed bounded filter query to recover to default paging', async () => {
    const wrapper = mountReviews({ reviews: [], totalCount: 0, error: 'Temporarily unavailable', query: { search: 'warm', rating: 5, sort: 'highest' } })
    const clear = wrapper.findAll('button').find(button => button.text() === 'Clear filters')!
    await clear.trigger('click')
    expect(wrapper.emitted('query-change')).toEqual([[{ search: undefined, rating: undefined, sort: 'newest' }]])
  })
  it('renders supplied fit evidence, distribution, and review cards without a generated summary', () => {
    const wrapper = mountReviews()

    expect(wrapper.text()).not.toContain('Review Highlights')
    expect(wrapper.text()).not.toContain('generated from customer reviews')
    expect(wrapper.text()).not.toContain('Customers most often mention comfort and grip.')
    expect(wrapper.text()).toContain('True to size')
    expect(wrapper.text()).toContain('Based on 2 reviews')
    expect(wrapper.text()).toContain('Warm commute glove')
    expect(wrapper.text()).toContain('Verified buyer')
  })

  it('uses Vuori-style black stars and Nuxt UI selects for review controls', () => {
    const wrapper = mountReviews()

    expect(wrapper.html()).toContain('text-[#333]')
    expect(wrapper.html()).toContain('text-[23px]')
    expect(wrapper.html()).not.toContain('text-[#A16207]')
    expect(wrapper.html()).not.toContain('text-[#FFA300]')
    expect(wrapper.findAllComponents(USelectStub)).toHaveLength(2)
  })

  it('emits full-result queries for search and star rating', async () => {
    const wrapper = mountReviews()

    expect(wrapper.get('[data-test="review-search"]').attributes('aria-label')).toBe('Search reviews')
    await wrapper.find('[data-test="review-star-filter"]').setValue('5')
    await wrapper.find('[data-test="review-search"]').setValue('warm')
    await wrapper.find('[data-test="review-search-form"]').trigger('submit')

    expect(wrapper.emitted('query-change')?.at(-1)).toEqual([{ search: 'warm', rating: 5, sort: 'newest' }])
  })

  it('emits sorting rather than reordering a partial loaded page', async () => {
    const wrapper = mountReviews()

    await wrapper.find('[data-test="review-sort"]').setValue('lowest')
    expect(wrapper.emitted('query-change')?.at(-1)).toEqual([{ sort: 'lowest' }])
    expect(wrapper.findAll('[data-test="review-title"]').map(node => node.text())).toEqual(['Warm commute glove', 'Runs snug'])
  })

  it('emits load-more and retry actions', async () => {
    const wrapper = mountReviews({ error: 'Reviews could not load.', reviews: [], hasMore: false })

    await wrapper.find('[data-test="review-retry"]').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)

    await wrapper.setProps({ error: null, reviews, hasMore: true })
    await wrapper.find('[data-test="review-load-more"]').trigger('click')
    expect(wrapper.emitted('load-more')).toHaveLength(1)
  })

  it('shows loading, empty, and filtered-empty states', async () => {
    const loading = mountReviews({ loading: true, reviews: [] })
    expect(loading.text()).toContain('Loading reviews')

    const empty = mountReviews({ rating: undefined, reviews: [], totalCount: 0, hasMore: false, highlights: undefined })
    expect(empty.text()).toContain('No reviews yet')

    const filteredEmpty = mountReviews({ reviews: [], totalCount: 0, query: { rating: 1, sort: 'newest' } })
    expect(filteredEmpty.text()).toContain('No reviews match these filters')
  })

  it('opens the mobile filters dialog from the left', async () => {
    const wrapper = mountReviews()
    await wrapper.find('[data-test="review-mobile-filter-open"]').trigger('click')
    expect(wrapper.get('[data-test="slideover"]').attributes('data-side')).toBe('left')
    expect(wrapper.find('[data-test="review-mobile-filter-drawer"]').exists()).toBe(true)
  })

  it('keeps mobile filter changes local until Apply and preserves the typed search', async () => {
    const wrapper = mountReviews({ query: { search: 'warm', sort: 'newest' } })
    await wrapper.find('[data-test="review-mobile-filter-open"]').trigger('click')
    const form = wrapper.get('[data-test="review-mobile-filter-drawer"]')
    await form.get('input').setValue('weatherproof')
    await form.get('select').setValue('5')
    expect(wrapper.emitted('query-change')).toBeUndefined()
    await form.trigger('submit')
    expect(wrapper.emitted('query-change')?.at(-1)).toEqual([{ search: 'weatherproof', rating: 5, sort: 'newest' }])
  })
})
