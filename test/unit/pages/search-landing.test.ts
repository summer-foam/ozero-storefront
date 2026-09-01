// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SearchLandingPage from '~~/app/pages/search/index.vue'
import type { SearchDiscovery } from '~~/types/search'

const pageMocks = vi.hoisted(() => ({
  load: vi.fn<() => Promise<unknown>>(),
  refresh: vi.fn(),
}))

const loadedDiscovery: SearchDiscovery = {
  words: ['winter gloves'],
  products: [{
    id: 'recommended-glove',
    slug: 'recommended-glove',
    title: 'Recommended Glove',
    image: '/recommended-glove.jpg',
    price: 49,
    currency: 'USD',
    available: true,
  }],
}

const discoveryData = ref<SearchDiscovery>({ words: [], products: [] })
const discoveryPending = ref(true)
const discoveryError = ref('')

mockNuxtImport('useSearchDiscovery', () => () => ({
  data: discoveryData,
  pending: discoveryPending,
  error: discoveryError,
  load: pageMocks.load,
  refresh: pageMocks.refresh,
}))

const stubs = {
  UInput: {
    template: '<input />',
  },
  UButton: {
    props: ['label'],
    template: '<button type="button">{{ label }}</button>',
  },
  ProductCardSkeleton: {
    template: '<div data-product-skeleton="true" />',
  },
  ProductCard: {
    props: ['product'],
    template: '<article data-product-card="true">{{ product.title }}</article>',
  },
  UIcon: {
    template: '<span />',
  },
}

describe('search landing page', () => {
  beforeEach(() => {
    pageMocks.load.mockReset()
    pageMocks.refresh.mockReset()
    discoveryData.value = { words: [], products: [] }
    discoveryPending.value = true
    discoveryError.value = ''
  })

  it('renders its search form and discovery skeletons without awaiting a pending load', async () => {
    pageMocks.load.mockReturnValue(new Promise(() => {}))
    const wrapper = mount(defineComponent({
      components: { SearchLandingPage },
      template: `
        <Suspense>
          <SearchLandingPage />
          <template #fallback><p>Loading page</p></template>
        </Suspense>
      `,
    }), { global: { stubs } })

    await nextTick()

    expect(pageMocks.load).toHaveBeenCalledTimes(1)
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.findAll('[data-product-skeleton="true"]')).toHaveLength(8)

    wrapper.unmount()
  })

  it('renders popular words and recommendations after discovery loads', async () => {
    pageMocks.load.mockImplementation(async () => {
      discoveryData.value = loadedDiscovery
      discoveryPending.value = false
      return loadedDiscovery
    })
    const wrapper = mount(defineComponent({
      components: { SearchLandingPage },
      template: '<Suspense><SearchLandingPage /></Suspense>',
    }), { global: { stubs } })
    await flushPromises()

    expect(wrapper.text()).toContain('winter gloves')
    expect(wrapper.get('[data-product-card="true"]').text()).toContain('Recommended Glove')

    wrapper.unmount()
  })

  it('retries a failed discovery request and restores its content', async () => {
    discoveryPending.value = false
    discoveryError.value = 'Unable to load recommendations.'
    pageMocks.load.mockResolvedValue({ words: [], products: [] })
    pageMocks.refresh.mockImplementation(async () => {
      discoveryData.value = loadedDiscovery
      discoveryError.value = ''
      return loadedDiscovery
    })
    const wrapper = mount(defineComponent({
      components: { SearchLandingPage },
      template: '<Suspense><SearchLandingPage /></Suspense>',
    }), { global: { stubs } })
    await flushPromises()

    await wrapper.get('button[type="button"]').trigger('click')
    await flushPromises()

    expect(pageMocks.refresh).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('winter gloves')
    expect(wrapper.text()).not.toContain('Unable to load recommendations.')

    wrapper.unmount()
  })

  it('describes the currently supported product search scope', async () => {
    pageMocks.load.mockResolvedValue({ words: [], products: [] })
    discoveryPending.value = false
    const wrapper = mount(defineComponent({
      components: { SearchLandingPage },
      template: '<Suspense><SearchLandingPage /></Suspense>',
    }), { global: { stubs } })
    await flushPromises()

    expect(wrapper.text()).toContain('Find OZERO products.')
    expect(wrapper.text()).not.toContain('collections, and stories')
    wrapper.unmount()
  })
})
