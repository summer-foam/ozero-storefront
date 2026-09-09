// @vitest-environment nuxt
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AboutPage from '~~/app/pages/about.vue'
import FAQPage from '~~/app/pages/faq.vue'
import type { AboutSection, SupportContentResponse } from '~~/types/support'

const { load } = vi.hoisted(() => ({ load: vi.fn() }))
mockNuxtImport('useSupportContent', () => load)
const global = { stubs: {
  NuxtImg: { props: ['src', 'alt'], template: '<img :src="src" :alt="alt" />' },
  NuxtLinkLocale: { props: ['to'], template: '<a :href="to"><slot /></a>' },
} }
const section: AboutSection = { title: 'From our workshop', eyebrow: 'OZERO', body: 'Our actual story', secondaryBody: '', image: { url: 'https://cdn.shopify.com/story.jpg', alt: 'Our workshop' }, button: { label: 'Discover gloves', url: '/collections' }, secondaryButton: { label: 'Read stories', url: '/blog' }, items: [{ id: 'daily', title: 'Daily durability', body: 'Tested for daily wear', kicker: '01', value: 'Daily', icon: 'i-lucide-shield-check' }] }

beforeEach(() => load.mockReset())
function response(data: SupportContentResponse) {
  const state = { data: ref(data), error: ref<Error | null>(null), pending: ref(false), refresh: vi.fn() }
  load.mockResolvedValue(state)
  return state
}

describe('Shopify support pages', () => {
  it('keeps all six About sections and renders managed images, CTAs and cards', async () => {
    response({ about: { hero: section, mission: section, craft: section, values: section, process: section, cta: section } })
    const wrapper = await mountSuspended(AboutPage, { global })
    expect(wrapper.findAll('main > section')).toHaveLength(6)
    expect(wrapper.find('h1').text()).toBe('From our workshop')
    expect(wrapper.findAll('img[src="https://cdn.shopify.com/story.jpg"]')).toHaveLength(2)
    expect(wrapper.find('a[href="/collections"]').text()).toContain('Discover gloves')
    expect(wrapper.text()).toContain('Daily durability')
    wrapper.unmount()
  })

  it('shows updating on About with no fabricated story or local image fallback', async () => {
    response({ about: { hero: null, mission: null, craft: null, values: null, process: null, cta: null } })
    const wrapper = await mountSuspended(AboutPage, { global })
    expect(wrapper.text()).toContain('Content is being updated')
    expect(wrapper.findAll('img')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('Warmth without bulk')
    wrapper.unmount()
  })

  it('retains FAQ category anchors and reveals the managed answer on accordion click', async () => {
    response({ categories: [{ slug: 'orders', title: 'Order help', description: 'Your purchases', items: [{ id: 'track', question: 'Where is my parcel?', answer: 'Follow the link in your email.' }] }] })
    const wrapper = await mountSuspended(FAQPage, { global })
    expect(wrapper.find('a[href="#orders"]').text()).toBe('Order help')
    const toggle = wrapper.findAll('button').find(button => button.text().includes('Where is my parcel?'))!
    await toggle.trigger('click')
    expect(wrapper.text()).toContain('Follow the link in your email.')
    wrapper.unmount()
  })

  it('keeps FAQ empty state distinct from a failed request and clears stale answers', async () => {
    const state = response({ categories: [] })
    const wrapper = await mountSuspended(FAQPage, { global })
    expect(wrapper.text()).toContain('Content is being updated')
    state.error.value = new Error('Failed')
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('We could not load this content')
    expect(wrapper.find('button').text()).toBe('Try again')
    wrapper.unmount()
  })
})
