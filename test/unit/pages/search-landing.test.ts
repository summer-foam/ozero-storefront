// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SearchLandingPage from '~~/app/pages/search/index.vue'

const pageMocks = vi.hoisted(() => ({
  load: vi.fn<() => Promise<unknown>>(),
  refresh: vi.fn(),
}))

const discoveryData = ref({ words: [], products: [] })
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
    template: '<article />',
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
})
