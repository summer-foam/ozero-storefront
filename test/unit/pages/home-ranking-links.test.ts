// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import HomePage from '~~/app/pages/index.vue'

mockNuxtImport('useHomePage', () => async () => ({
  heroSlides: ref([]),
  bestSellers: ref([]),
  newArrivals: ref([]),
  categories: ref([]),
  editorial: ref({}),
  pending: ref(false),
}))

const sectionStub = (name: string) => defineComponent({
  name,
  props: ['viewAllTo'],
  template: '<div :data-section="$options.name" :data-view-all="viewAllTo" />',
})

describe('homepage ranking links', () => {
  it('links both product sections to their complete ranking pages', async () => {
    const wrapper = mount(defineComponent({
      components: { HomePage },
      template: '<Suspense><HomePage /></Suspense>',
    }), {
      global: {
        stubs: {
          HeroSection: true,
          ProductGridSkeleton: true,
          BestSellersSection: sectionStub('BestSellersSection'),
          NewArrivalsSection: sectionStub('NewArrivalsSection'),
          EditorialBanner: true,
          CategoryTiles: true,
          BlogPreview: true,
        },
      },
    })
    await flushPromises()

    expect(wrapper.get('[data-section="BestSellersSection"]').attributes('data-view-all')).toBe('/best-sellers')
    expect(wrapper.get('[data-section="NewArrivalsSection"]').attributes('data-view-all')).toBe('/new-arrivals')
    wrapper.unmount()
  })
})
