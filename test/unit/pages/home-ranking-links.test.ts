// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import HomePage from '~~/app/pages/index.vue'
import type { BestSeller } from '~~/types/product'

const exclusiveProducts = ref<BestSeller[]>([])
const pending = ref(false)

mockNuxtImport('useHomePage', () => async () => ({
  heroSlides: ref([]),
  bestSellers: ref([]),
  onlyAtOzero: exclusiveProducts,
  newArrivals: ref([]),
  categories: ref([]),
  editorial: ref({}),
  pending,
}))

const sectionStub = (name: string) => defineComponent({
  name,
  props: ['viewAllTo'],
  template: '<div :data-section="$options.name" :data-view-all="viewAllTo" />',
})

async function mountHome() {
  const wrapper = mount(defineComponent({
    components: { HomePage },
    template: '<Suspense><HomePage /></Suspense>',
  }), {
    global: {
      stubs: {
        HeroSection: true,
        ProductGridSkeleton: { props: ['title'], template: '<div :data-skeleton="title" />' },
        BestSellersSection: sectionStub('BestSellersSection'),
        NewArrivalsSection: sectionStub('NewArrivalsSection'),
        EditorialBanner: { template: '<div data-editorial />' },
        CategoryTiles: true,
        BlogPreview: true,
      },
    },
  })
  await flushPromises()
  return wrapper
}

describe('homepage ranking links', () => {
  it('shows the exclusive section between Editorial and New Arrivals when products are available', async () => {
    pending.value = true
    exclusiveProducts.value = []
    const wrapper = await mountHome()

    expect(wrapper.find('[data-skeleton="Only at OZERO"]').exists()).toBe(true)
    pending.value = false
    await flushPromises()
    expect(wrapper.find('[data-view-all="/only-at-ozero"]').exists()).toBe(false)

    exclusiveProducts.value = [{ id: '1', slug: 'glove', title: 'Glove', image: '', price: 20, currency: 'USD', available: true }]
    await flushPromises()
    expect(wrapper.findAll('[data-view-all], [data-editorial]').map(section => section.attributes('data-view-all') ?? 'editorial')).toEqual([
      '/best-sellers', 'editorial', '/only-at-ozero', '/new-arrivals',
    ])
    wrapper.unmount()
  })
})
