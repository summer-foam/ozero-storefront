// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CollectionPage from '~~/app/pages/collections/[slug].vue'

const pageMocks = vi.hoisted(() => ({
  useHead: vi.fn(),
  useSeoMeta: vi.fn(),
  loadMore: vi.fn(),
  refresh: vi.fn(),
  update: vi.fn(),
  navigateTo: vi.fn(),
  showError: vi.fn(),
}))

const filters = ref({ sort: 'featured' as const, page: 2, specs: {} })
const loadingMore = ref(true)
const loadMoreError = ref<string | null>(null)
const pageCount = ref(3)
const category = ref<{ id: string; slug: string; title: string; description: string } | null>({
  id: '1',
  slug: 'winter',
  title: 'Winter Gloves',
  description: 'Warm hands.',
})

mockNuxtImport('useHead', () => pageMocks.useHead)
mockNuxtImport('useSeoMeta', () => pageMocks.useSeoMeta)
mockNuxtImport('navigateTo', () => pageMocks.navigateTo)
mockNuxtImport('showError', () => pageMocks.showError)
mockNuxtImport('useCollection', () => () => ({
  category,
  spec: ref({ facets: [], maxPrice: 100 }),
  filters,
  products: ref([{ id: '1', slug: 'glove', title: 'Glove', image: '/g.jpg', price: 49, currency: 'USD', available: true }]),
  totalCount: ref(24),
  pageCount,
  banner: ref('/banners/winter.jpg'),
  hasMore: ref(true),
  pending: ref(false),
  loadingMore,
  loadMoreError,
  error: ref(null),
  refresh: pageMocks.refresh,
  update: pageMocks.update,
  loadMore: pageMocks.loadMore,
}))

const stubs = {
  CollectionHeader: {
    props: ['title', 'description', 'count', 'breadcrumb', 'banner'],
    template: '<header :data-banner="banner">{{ title }}</header>',
  },
  CollectionToolbar: { template: '<div />' },
  CollectionFilters: { template: '<div />' },
  CollectionGrid: {
    props: ['loading'],
    template: '<div data-collection-grid :data-loading="String(loading)" />',
  },
  LoadMoreButton: {
    props: ['loading', 'error'],
    template: '<button data-load-more :data-loading="String(loading)" :data-error="error || undefined" />',
  },
  EmptyState: { template: '<div />' },
  ErrorState: { template: '<div />' },
  USlideover: { template: '<div><slot name="body" /><slot name="footer" /></div>' },
  UButton: { template: '<button />' },
}

async function mountPage() {
  const wrapper = mount(defineComponent({
    components: { CollectionPage },
    template: '<Suspense><CollectionPage /></Suspense>',
  }), { global: { stubs } })
  await flushPromises()
  return wrapper
}

describe('collection page', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    filters.value = { sort: 'featured', page: 2, specs: {} }
    loadingMore.value = true
    loadMoreError.value = null
    pageCount.value = 3
    category.value = { id: '1', slug: 'winter', title: 'Winter Gloves', description: 'Warm hands.' }
    pageMocks.navigateTo.mockResolvedValue(undefined)
    await useRouter().push('/collections/winter?page=2')
  })

  it('passes the collection banner and append loading state to their components', async () => {
    const wrapper = await mountPage()

    expect(wrapper.get('header').attributes('data-banner')).toBe('/banners/winter.jpg')
    expect(wrapper.get('[data-collection-grid]').attributes('data-loading')).toBe('true')
    expect(wrapper.get('[data-load-more]').attributes('data-loading')).toBe('true')
    wrapper.unmount()
  })

  it('uses a self-referencing canonical for paginated collection results', async () => {
    const wrapper = await mountPage()
    const headFactory = pageMocks.useHead.mock.calls.at(-1)?.[0] as () => { link: Array<{ rel: string; href: string }> }
    const head = headFactory()
    const origin = String(useRuntimeConfig().public.siteUrl).replace(/\/$/, '')

    expect(head.link).toContainEqual({ rel: 'canonical', href: `${origin}/collections/winter?page=2` })
    expect(head.link).toContainEqual({ rel: 'prev', href: `${origin}/collections/winter` })
    expect(head.link).toContainEqual({ rel: 'next', href: `${origin}/collections/winter?page=3` })
    wrapper.unmount()
  })

  it('redirects an out-of-range page to the last page while preserving filters', async () => {
    filters.value = { sort: 'newest', page: 9, specs: { 10: ['20'] } }
    pageCount.value = 3
    await useRouter().push('/collections/winter?page=9&sort=newest&spec_10=20')

    const wrapper = await mountPage()

    expect(pageMocks.navigateTo).toHaveBeenCalledWith({
      path: '/collections/winter',
      query: { sort: 'newest', page: '3', spec_10: '20' },
    }, { replace: true, redirectCode: 302 })
    wrapper.unmount()
  })

  it('shows a Nuxt 404 without rejecting client-side setup for an unknown collection slug', async () => {
    category.value = null
    const wrapper = await mountPage()

    expect(pageMocks.showError).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 404,
      statusMessage: 'Collection not found',
    }))
    wrapper.unmount()
  })
})
