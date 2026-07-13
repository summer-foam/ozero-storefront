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
      },
    },
  })
}

describe('ProductReviews', () => {
  it('renders review highlights, fit signal, distribution, and review cards', () => {
    const wrapper = mountReviews()

    expect(wrapper.text()).toContain('Review Highlights')
    expect(wrapper.text()).toContain('generated from customer reviews')
    expect(wrapper.text()).toContain('Customers most often mention comfort and grip.')
    expect(wrapper.text()).toContain('True to size')
    expect(wrapper.text()).toContain('Based on 2 reviews')
    expect(wrapper.text()).toContain('Warm commute glove')
    expect(wrapper.text()).toContain('Verified buyer')
  })

  it('uses PDP gold stars and Nuxt UI selects for review controls', () => {
    const wrapper = mountReviews()

    expect(wrapper.html()).toContain('text-[#FFA300]')
    expect(wrapper.html()).toContain('text-[23px]')
    expect(wrapper.html()).not.toContain('text-[#A16207]')
    expect(wrapper.html()).not.toContain('text-sm text-[#FFA300]')
    expect(wrapper.findAllComponents(USelectStub)).toHaveLength(2)
  })

  it('gives review controls accessible names without wrapping component controls in labels', () => {
    const wrapper = mountReviews()

    expect(wrapper.find('[data-test="review-star-filter"]').attributes('aria-label')).toBe('Filter reviews')
    expect(wrapper.find('[data-test="review-sort"]').attributes('aria-label')).toBe('Sort reviews')
    expect(wrapper.findAll('label')).toHaveLength(0)
  })

  it('filters loaded reviews by star rating', async () => {
    const wrapper = mountReviews()

    await wrapper.find('[data-test="review-star-filter"]').setValue('5')
    expect(wrapper.text()).toContain('Warm commute glove')
    expect(wrapper.text()).not.toContain('Runs snug')
  })

  it('sorts loaded reviews on the client', async () => {
    const wrapper = mountReviews()

    await wrapper.find('[data-test="review-sort"]').setValue('lowest')
    const titles = wrapper.findAll('[data-test="review-title"]').map(node => node.text())

    expect(titles).toEqual(['Runs snug', 'Warm commute glove'])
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

    const filteredEmpty = mountReviews()
    await filteredEmpty.find('[data-test="review-star-filter"]').setValue('1')
    expect(filteredEmpty.text()).toContain('No reviews match these filters')
  })
})
