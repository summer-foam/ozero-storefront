// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RankedProductsPage from '~~/components/collection/RankedProductsPage.vue'
import type { RankedProductKind } from '~~/utils/ranked-products'

const mocks = vi.hoisted(() => ({
  useHead: vi.fn(),
  loadMore: vi.fn(),
  refresh: vi.fn(),
}))

const products = ref([{
  id: '1', slug: 'glove', title: 'Glove', image: '/glove.jpg', price: 49, currency: 'USD', available: true,
}])

mockNuxtImport('useHead', () => mocks.useHead)
mockNuxtImport('useRankedProducts', () => () => ({
  products,
  totalCount: ref<number | undefined>(undefined),
  hasMore: ref(true),
  pending: ref(false),
  loadingMore: ref(false),
  loadMoreError: ref(null),
  error: ref(null),
  refresh: mocks.refresh,
  loadMore: mocks.loadMore,
}))

const stubs = {
  CollectionHeader: {
    props: ['title', 'description', 'count', 'breadcrumb'],
    template: '<header :data-title="title" :data-description="description" :data-count="count" />',
  },
  CollectionGrid: {
    props: ['products', 'analyticsList'],
    template: '<div data-grid :data-products="products.length" :data-list="analyticsList.id" />',
  },
  LoadMoreButton: {
    props: ['shown', 'total', 'hasMore'],
    emits: ['load'],
    template: '<button data-load-more :data-total="total" @click="$emit(\'load\')" />',
  },
  ErrorState: { template: '<div data-error />' },
  EmptyState: { template: '<div data-empty />' },
  UButton: true,
}

async function mountPage(kind: RankedProductKind) {
  const wrapper = mount(defineComponent({
    components: { RankedProductsPage },
    template: `<Suspense><RankedProductsPage kind="${kind}" /></Suspense>`,
  }), { global: { stubs } })
  await flushPromises()
  return wrapper
}

describe('RankedProductsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the best-seller ranking with PLP components and an unknown total', async () => {
    const wrapper = await mountPage('best-sellers')

    expect(wrapper.get('header').attributes('data-title')).toBe('Best Sellers')
    expect(wrapper.get('[data-grid]').attributes('data-list')).toBe('ranking:best-sellers')
    expect(wrapper.get('[data-load-more]').attributes('data-total')).toBeUndefined()

    await wrapper.get('[data-load-more]').trigger('click')
    expect(mocks.loadMore).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('emits a self-referencing canonical for a paginated new-arrivals page', async () => {
    await useRouter().push('/new-arrivals?page=2')
    const wrapper = await mountPage('new-arrivals')
    const headFactory = mocks.useHead.mock.calls.at(-1)?.[0] as () => { link: Array<{ rel: string; href: string }> }
    const origin = String(useRuntimeConfig().public.siteUrl).replace(/\/$/, '')

    expect(headFactory().link).toContainEqual({ rel: 'canonical', href: `${origin}/new-arrivals?page=2` })
    wrapper.unmount()
  })

  it('renders Only at OZERO copy, canonical URL, and breadcrumbs', async () => {
    await useRouter().push('/only-at-ozero')
    const wrapper = await mountPage('only-at-ozero')
    const headFactory = mocks.useHead.mock.calls.at(-1)?.[0] as () => {
      link: Array<{ rel: string; href: string }>
      script: Array<{ innerHTML: string }>
    }
    const origin = String(useRuntimeConfig().public.siteUrl).replace(/\/$/, '')

    expect(wrapper.get('header').attributes('data-title')).toBe('Only at OZERO')
    expect(wrapper.get('header').attributes('data-description')).toBe('Exclusive styles you can only find at OZERO.')
    expect(headFactory().link).toContainEqual({ rel: 'canonical', href: `${origin}/only-at-ozero` })
    expect(JSON.parse(headFactory().script[0]!.innerHTML)).toMatchObject({
      '@type': 'BreadcrumbList',
      itemListElement: [{ name: 'Home' }, { name: 'Only at OZERO', item: `${origin}/only-at-ozero` }],
    })
    wrapper.unmount()
  })
})
