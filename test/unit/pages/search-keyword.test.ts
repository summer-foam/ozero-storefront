// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SearchKeywordPage from '~~/app/pages/search/[keyword].vue'
import type { SearchDiscovery as SearchDiscoveryData } from '~~/types/search'

const pageMocks = vi.hoisted(() => ({
  navigateTo: vi.fn(),
  loadDiscovery: vi.fn(),
  refreshDiscovery: vi.fn(),
}))

const resultProducts = ref<unknown[]>([])
const resultPending = ref(false)
const resultInitialError = ref('')
const resultAppendError = ref('')
const discoveryData = ref<SearchDiscoveryData>({ words: [], products: [] })
const discoveryPending = ref(false)
const discoveryError = ref('')

const loadedDiscovery: SearchDiscoveryData = {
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

mockNuxtImport('navigateTo', () => pageMocks.navigateTo)
mockNuxtImport('useSearchResults', () => () => ({
  products: resultProducts,
  totalCount: ref(0),
  pending: resultPending,
  initialError: resultInitialError,
  appendError: resultAppendError,
  hasMore: ref(false),
  retry: vi.fn(),
  loadMore: vi.fn(),
}))
mockNuxtImport('useSearchDiscovery', () => () => ({
  data: discoveryData,
  pending: discoveryPending,
  error: discoveryError,
  load: pageMocks.loadDiscovery,
  refresh: pageMocks.refreshDiscovery,
}))

const stubs = {
  UInput: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<input data-search-input="true" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  UButton: {
    props: ['label', 'type'],
    template: '<button :type="type">{{ label }}</button>',
  },
  SearchResults: {
    template: '<section><slot name="discovery" /></section>',
  },
  SearchDiscovery: {
    props: ['data', 'pending'],
    template: `
      <section
        v-if="pending || data.words.length || data.products.length"
        data-keyword-discovery="true"
        :data-pending="String(pending)"
      >
        <span v-for="word in data.words" :key="word">{{ word }}</span>
        <article v-for="product in data.products" :key="product.id">{{ product.title }}</article>
      </section>
    `,
  },
}

async function mountPage() {
  const wrapper = mount(defineComponent({
    components: { SearchKeywordPage },
    template: '<Suspense><SearchKeywordPage /></Suspense>',
  }), { global: { stubs } })
  await flushPromises()
  return wrapper
}

describe('search keyword page', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    resultProducts.value = []
    resultPending.value = false
    resultInitialError.value = ''
    resultAppendError.value = ''
    discoveryData.value = { words: [], products: [] }
    discoveryPending.value = false
    discoveryError.value = ''
    pageMocks.navigateTo.mockResolvedValue(undefined)
    await useRouter().push({ path: '/search/winter', query: { page: '3', source: 'header' } })
  })

  it('synchronizes the input to route keyword changes and drops old query values on submit', async () => {
    const wrapper = await mountPage()
    const input = wrapper.get('[data-search-input="true"]')
    expect(input.attributes('value')).toBe('winter')

    await useRouter().push({ path: '/search/summer', query: { page: '4', source: 'header' } })
    await nextTick()
    expect(input.attributes('value')).toBe('summer')

    await input.setValue(' rain gloves ')
    await wrapper.get('form').trigger('submit')

    expect(pageMocks.navigateTo).toHaveBeenCalledWith('/search/rain%20gloves')
    wrapper.unmount()
  })

  it('does not load discovery while an empty result has an append restoration error', async () => {
    resultAppendError.value = 'Page two unavailable'

    const wrapper = await mountPage()
    expect(pageMocks.loadDiscovery).not.toHaveBeenCalled()

    resultAppendError.value = ''
    await nextTick()
    expect(pageMocks.loadDiscovery).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('renders discovery content after a successful empty search', async () => {
    pageMocks.loadDiscovery.mockImplementation(async () => {
      discoveryData.value = loadedDiscovery
      return loadedDiscovery
    })

    const wrapper = await mountPage()

    expect(pageMocks.loadDiscovery).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-keyword-discovery="true"]').text()).toContain('winter gloves')
    expect(wrapper.get('[data-keyword-discovery="true"]').text()).toContain('Recommended Glove')

    wrapper.unmount()
  })

  it('keeps discovery loading feedback visible while an empty search starts recommendations', async () => {
    pageMocks.loadDiscovery.mockReturnValue(new Promise(() => {}))

    const wrapper = await mountPage()

    expect(pageMocks.loadDiscovery).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-keyword-discovery="true"]').attributes('data-pending')).toBe('true')

    wrapper.unmount()
  })

  it('clears discovery loading feedback after an empty discovery request settles', async () => {
    let resolveDiscovery!: (value: SearchDiscoveryData) => void
    pageMocks.loadDiscovery.mockReturnValue(new Promise((resolve) => {
      resolveDiscovery = resolve
    }))

    const wrapper = await mountPage()

    expect(wrapper.get('[data-keyword-discovery="true"]').attributes('data-pending')).toBe('true')

    resolveDiscovery({ words: [], products: [] })
    await flushPromises()

    expect(wrapper.find('[data-keyword-discovery="true"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('describes the currently supported product search scope', async () => {
    const wrapper = await mountPage()

    expect(wrapper.text()).toContain('Find OZERO products.')
    expect(wrapper.text()).not.toContain('collections, and stories')

    wrapper.unmount()
  })
})
