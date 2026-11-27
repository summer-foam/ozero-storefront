// @vitest-environment nuxt
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import HelpPage from '~~/app/pages/help.vue'
import type { SupportContentResponse } from '~~/types/support'

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  useHead: vi.fn(),
  useSeoMeta: vi.fn(),
}))

mockNuxtImport('useSupportContent', () => mocks.load)
mockNuxtImport('useHead', () => mocks.useHead)
mockNuxtImport('useSeoMeta', () => mocks.useSeoMeta)

const global = {
  stubs: {
    NuxtLinkLocale: {
      props: ['to'],
      template: '<a :href="to"><slot /></a>',
    },
  },
}

async function mountPage() {
  const wrapper = mount(defineComponent({
    components: { HelpPage },
    template: '<Suspense><HelpPage /></Suspense>',
  }), { global })
  await flushPromises()
  return wrapper
}

function response(data: SupportContentResponse) {
  const state = {
    data: ref(data),
    error: ref<Error | null>(null),
    pending: ref(false),
    refresh: vi.fn(),
  }
  mocks.load.mockResolvedValue(state)
  return state
}

function flattenKeys(value: unknown, prefix = '', result: Record<string, string> = {}): Record<string, string> {
  if (typeof value === 'string') {
    result[prefix] = value
    return result
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result
  for (const [key, child] of Object.entries(value)) {
    flattenKeys(child, prefix ? `${prefix}.${key}` : key, result)
  }
  return result
}

describe('Help & Support hub page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders self-service shortcuts, 4 policy links, and Shopify FAQ category previews', async () => {
    response({
      categories: [
        {
          slug: 'orders',
          title: 'Orders & Delivery',
          description: 'Track parcels and delivery estimates.',
          items: [
            { id: 'q1', question: 'How do I track my parcel?', answer: 'Use your order number.' },
            { id: 'q2', question: 'When will my order ship?', answer: 'Within 1-2 business days.' },
            { id: 'q3', question: 'Can I change my address?', answer: 'Contact us before dispatch.' },
            { id: 'q4', question: 'Fourth hidden preview question?', answer: 'Only top 3 preview.' },
          ],
        },
        {
          slug: 'sizing',
          title: 'Glove Sizing',
          description: 'Fit and measurement guidance.',
          items: [],
        },
      ],
    })

    const wrapper = await mountPage()

    expect(mocks.load).toHaveBeenCalledWith('faq')
    expect(wrapper.find('h1').text()).toBe('Help & Support')

    const hrefs = wrapper.findAll('a').map(link => link.attributes('href'))
    expect(hrefs).toEqual(expect.arrayContaining([
      '/',
      '/orders/track',
      '/account/orders',
      '/size-guide',
      '/contact',
      '/faq',
      '/faq#orders',
      '/faq#sizing',
      '/policies/shipping',
      '/policies/returns',
      '/policies/privacy',
      '/policies/terms',
    ]))

    expect(wrapper.text()).toContain('Orders & Delivery')
    expect(wrapper.text()).toContain('4 answers')
    expect(wrapper.text()).toContain('How do I track my parcel?')
    expect(wrapper.text()).toContain('When will my order ship?')
    expect(wrapper.text()).toContain('Can I change my address?')
    expect(wrapper.text()).not.toContain('Fourth hidden preview question?')

    expect(wrapper.text()).toContain('Glove Sizing')
    expect(wrapper.text()).toContain('0 answers')
    expect(wrapper.text()).toContain('Questions for this topic are being updated.')

    wrapper.unmount()
  })

  it('keeps static self-service and policy links visible when FAQ loading fails or returns empty', async () => {
    const state = response({
      categories: [
        {
          slug: 'orders',
          title: 'Orders & Delivery',
          description: 'Track parcels.',
          items: [{ id: 'q1', question: 'Where is my parcel?', answer: 'Email link.' }],
        },
      ],
    })

    const wrapper = await mountPage()
    expect(wrapper.text()).toContain('Orders & Delivery')

    state.pending.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Loading content')
    expect(wrapper.text()).not.toContain('Orders & Delivery')

    state.pending.value = false
    state.error.value = new Error('Shopify unavailable')
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('We could not load this content')
    expect(wrapper.text()).not.toContain('Orders & Delivery')

    await wrapper.get('button').trigger('click')
    expect(state.refresh).toHaveBeenCalledOnce()

    state.error.value = null
    state.data.value = { categories: [] }
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Content is being updated.')

    const hrefs = wrapper.findAll('a').map(link => link.attributes('href'))
    expect(hrefs).toEqual(expect.arrayContaining([
      '/orders/track',
      '/account/orders',
      '/size-guide',
      '/contact',
      '/policies/shipping',
      '/policies/returns',
      '/policies/privacy',
      '/policies/terms',
    ]))

    wrapper.unmount()
  })

  it('configures canonical link and escaped BreadcrumbList JSON-LD via useHead and indexable SEO meta', async () => {
    response({ categories: [] })
    const wrapper = await mountPage()

    const baseUrl = String(useRuntimeConfig().public.siteUrl).replace(/\/$/, '')
    const headCalls = mocks.useHead.mock.calls.map(([arg]) => (typeof arg === 'function' ? arg() : arg)) as Array<{
      link?: Array<{ rel: string; href: string }>
      script?: Array<{ key?: string; type: string; innerHTML: string }>
      meta?: Array<{ name?: string; property?: string; content?: string }>
      title?: string
    }>

    const canonicalCall = headCalls.find(call => call.link?.some(item => item.rel === 'canonical'))
    expect(canonicalCall?.link).toContainEqual({ rel: 'canonical', href: `${baseUrl}/help` })

    const breadcrumbScript = canonicalCall?.script?.find(item => item.key === 'help-breadcrumb')
    expect(breadcrumbScript?.type).toBe('application/ld+json')
    expect(breadcrumbScript?.innerHTML).not.toContain('<')
    expect(JSON.parse(breadcrumbScript!.innerHTML)).toMatchObject({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
        { '@type': 'ListItem', position: 2, name: 'Help & Support', item: `${baseUrl}/help` },
      ],
    })

    const hasNoindex = headCalls.some(call =>
      call.meta?.some(entry => entry.name === 'robots' && String(entry.content).includes('noindex')),
    )
    expect(hasNoindex).toBe(false)

    wrapper.unmount()
  })

  it('keeps en/ja/ko content.json keys identical and removes the placeholder copy key', () => {
    const locales = ['en', 'ja', 'ko'] as const
    const contentCatalogs = locales.map((locale) => {
      const json = JSON.parse(readFileSync(resolve(process.cwd(), `i18n/locales/${locale}/content.json`), 'utf8'))
      return flattenKeys(json)
    })

    const baseKeys = Object.keys(contentCatalogs[0]!).sort()
    for (const catalog of contentCatalogs) {
      expect(Object.keys(catalog).sort()).toEqual(baseKeys)
      for (const [key, value] of Object.entries(catalog)) {
        expect(value.trim().length, `Empty value at ${key}`).toBeGreaterThan(0)
      }
    }

    expect(contentCatalogs[0]!['content.help.faqSection.articleCount']).toContain('{count}')
    expect(contentCatalogs[1]!['content.help.faqSection.articleCount']).toContain('{count}')
    expect(contentCatalogs[2]!['content.help.faqSection.articleCount']).toContain('{count}')

    for (const locale of locales) {
      const copyJson = JSON.parse(readFileSync(resolve(process.cwd(), `i18n/locales/${locale}/copy.json`), 'utf8')) as {
        copy: Record<string, string>
      }
      expect(copyJson.copy.helpCenterIsComingSoon_138q33v).toBeUndefined()
    }
  })
})
