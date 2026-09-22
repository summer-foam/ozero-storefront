// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HeroSection from '~~/components/sections/HeroSection.vue'
import type { HomeHero } from '~~/types/cms-section'

const slides: HomeHero[] = [
  {
    eyebrow: 'First',
    title: 'First slide',
    subtitle: 'First description',
    imageSrc: '/first.jpg',
    primaryCta: { label: 'Shop', to: '/shop' },
    secondaryCta: { label: 'About', to: '/about' },
  },
  {
    eyebrow: 'Second',
    title: 'Second slide',
    subtitle: 'Second description',
    imageSrc: '/second.jpg',
    primaryCta: { label: 'Shop', to: '/shop' },
    secondaryCta: { label: 'About', to: '/about' },
  },
]

const stubs = {
  NuxtImg: {
    props: ['src', 'loading', 'preload', 'fetchpriority', 'sizes', 'width', 'height', 'format', 'quality'],
    template: '<img :src="src" :loading="loading" :data-preload="preload" :fetchpriority="fetchpriority" :sizes="sizes" :width="width" :height="height" :data-format="format" :data-quality="quality" />',
  },
  NuxtLinkLocale: { props: ['to'], template: '<a :href="to"><slot /></a>' },
  UIcon: true,
}

function mountHero(input: HomeHero[] = slides) {
  return mount(HeroSection, {
    props: { slides: input },
    global: {
      stubs,
      mocks: { $t: (key: string) => key },
    },
  })
}

describe('HeroSection', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('renders nothing when Shopify has no usable banners', () => {
    expect(mountHero([]).find('section').exists()).toBe(false)
  })

  it('prioritizes only the first responsive hero image with stable dimensions', () => {
    const images = mountHero().findAll('img')

    expect(images[0]?.attributes()).toMatchObject({
      loading: 'eager',
      fetchpriority: 'high',
      sizes: 'sm:100vw md:100vw lg:100vw xl:100vw 2xl:100vw',
      width: '1920',
      height: '1080',
      'data-format': 'webp',
      'data-quality': '78',
    })
    expect(images[0]?.attributes('data-preload')).toBeUndefined()
    expect(images[1]?.attributes()).toMatchObject({
      loading: 'lazy',
      fetchpriority: 'low',
    })
  })

  it('shows slide dots and selects a slide from a dot', async () => {
    const wrapper = mountHero()
    const dots = wrapper.findAll('[data-hero-dot]')

    expect(dots).toHaveLength(2)
    expect(dots[0]?.attributes('aria-current')).toBe('true')

    await dots[1]?.trigger('click')

    expect(wrapper.get('h1').text()).toBe('Second slide')
    expect(dots[1]?.attributes('aria-current')).toBe('true')
  })

  it('pauses autoplay while hovered and resumes after leaving', async () => {
    const wrapper = mountHero()
    const section = wrapper.get('section')

    await section.trigger('pointerenter')
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.get('h1').text()).toBe('First slide')

    await section.trigger('pointerleave')
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.get('h1').text()).toBe('Second slide')
  })

  it('does not restart autoplay from the play control until hover ends', async () => {
    const wrapper = mountHero()
    const section = wrapper.get('section')

    await section.trigger('pointerenter')
    await wrapper.get('button[aria-label="Pause"]').trigger('click')
    await wrapper.get('button[aria-label="Play"]').trigger('click')
    await vi.advanceTimersByTimeAsync(5000)

    expect(wrapper.get('h1').text()).toBe('First slide')

    await section.trigger('pointerleave')
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.get('h1').text()).toBe('Second slide')
  })

  it('moves to the next slide after a left swipe', async () => {
    const wrapper = mountHero()
    const section = wrapper.get('section')

    await section.trigger('touchstart', { touches: [{ clientX: 200 }] })
    await section.trigger('touchend', { changedTouches: [{ clientX: 80 }] })

    expect(wrapper.get('h1').text()).toBe('Second slide')
  })
})
