// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import ProductGallery from '~~/components/product/ProductGallery.vue'

const CarouselStub = defineComponent({
  name: 'UCarousel',
  props: {
    items: { type: Array as PropType<string[]>, required: true },
    ui: { type: Object as PropType<Record<string, string>>, default: () => ({}) },
  },
  emits: ['select'],
  setup(props, { emit, slots, expose }) {
    expose({ emblaApi: { scrollTo: (index: number) => emit('select', index) } })
    return () => h('div', { 'data-test': 'carousel' }, props.items.map((item, index) =>
      slots.default?.({ item, index }),
    ))
  },
})

const ImageStub = defineComponent({
  name: 'NuxtImg',
  props: ['src', 'alt', 'sizes', 'loading', 'preload', 'width'],
  template: '<img :src="src" :alt="alt" />',
})

const ModalStub = defineComponent({
  name: 'UModal',
  emits: ['update:open', 'after:leave'],
  setup(_, { emit, slots }) {
    return () => h('section', { 'data-test': 'lightbox' }, slots.content?.({
      close: () => emit('update:open', false),
    }))
  },
})

const stubs = {
  UCarousel: CarouselStub,
  UModal: ModalStub,
  NuxtImg: ImageStub,
  UIcon: true,
}

describe('ProductGallery', () => {
  it('opens the fullscreen gallery when the desktop main image is clicked', async () => {
    const wrapper = mount(ProductGallery, { props: { images: ['/one.jpg'], alt: 'Winter glove' }, global: { stubs } })
    await wrapper.get('[aria-label="Zoom Winter glove — image 1"]').trigger('click', { detail: 0 })
    expect(wrapper.find('[data-test="lightbox"]').exists()).toBe(true)
  })

  it('uses a main carousel and lets a thumbnail select its image', async () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })

    expect(wrapper.findAllComponents(CarouselStub)).toHaveLength(1)
    const thumbnail = wrapper.get('[aria-label="View image 2"]')
    await thumbnail.trigger('click')
    expect(thumbnail.attributes('aria-current')).toBe('true')
  })

  it('returns to the first image when the selected variant changes the gallery order', async () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })
    wrapper.findComponent(CarouselStub).vm.$emit('select', 1)
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[aria-label="Go to image 2"]').attributes('aria-current')).toBe('true')

    await wrapper.setProps({ images: ['/variant.jpg', '/one.jpg', '/two.jpg'] })
    expect(wrapper.get('[aria-label="Go to image 1"]').attributes('aria-current')).toBe('true')
  })

  it('moves the main carousel to the image chosen in the fullscreen gallery', async () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })
    const mainCarousel = wrapper.findComponent(CarouselStub)
    const mainApi = (mainCarousel.vm as unknown as { $: { exposed: { emblaApi: { scrollTo: (index: number) => void } } } }).$.exposed.emblaApi
    const scrollTo = vi.spyOn(mainApi, 'scrollTo')

    await wrapper.get('[aria-label="Zoom Winter glove — image 1"]').trigger('click', { detail: 0 })
    wrapper.findAllComponents(CarouselStub).at(-1)?.vm.$emit('select', 1)
    await wrapper.get('[aria-label="Close"]').trigger('click')

    expect(scrollTo).toHaveBeenCalledWith(1)
  })

  it('keeps the fullscreen carousel mounted until its exit transition completes', async () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })

    expect(wrapper.find('[data-test="lightbox"]').exists()).toBe(false)

    await wrapper.get('[aria-label="Zoom Winter glove — image 2"]').trigger('click', { detail: 0 })
    expect(wrapper.find('[data-test="lightbox"]').exists()).toBe(true)

    await wrapper.get('[aria-label="Close"]').trigger('click')
    expect(wrapper.find('[data-test="lightbox"]').exists()).toBe(true)

    wrapper.findComponent(ModalStub).vm.$emit('after:leave')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-test="lightbox"]').exists()).toBe(false)
  })

  it('gives each fullscreen image a desktop-sized Nuxt Image candidate', async () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })

    await wrapper.get('[aria-label="Zoom Winter glove — image 1"]').trigger('click', { detail: 0 })

    const images = wrapper.findAllComponents(ImageStub)
    expect(images.slice(-2).map(image => image.props('sizes')))
      .toEqual(['100vw md:1440px', '100vw md:1440px'])
  })

  it('gives fullscreen carousel slides a resolved height for their images', async () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })

    await wrapper.get('[aria-label="Zoom Winter glove — image 1"]').trigger('click', { detail: 0 })

    const carousels = wrapper.findAllComponents(CarouselStub)
    expect(carousels.at(-1)?.props('ui')).toMatchObject({ item: 'basis-full h-full' })
  })

  it('gives fullscreen images a measurable area before their source loads', async () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })

    await wrapper.get('[aria-label="Zoom Winter glove — image 1"]').trigger('click', { detail: 0 })

    const images = wrapper.findAll('img').slice(-2)
    expect(images.every(image => image.classes().includes('h-full') && image.classes().includes('w-full')))
      .toBe(true)
  })

  it('fades the newly selected fullscreen image in while the previous image fades out', async () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })

    await wrapper.get('[aria-label="Zoom Winter glove — image 1"]').trigger('click', { detail: 0 })

    const lightboxImages = wrapper.find('[data-test="lightbox"]').findAll('img')
    expect(lightboxImages[0]?.classes()).toContain('opacity-100')
    expect(lightboxImages[1]?.classes()).toContain('opacity-0')

    wrapper.findAllComponents(CarouselStub).at(-1)?.vm.$emit('select', 1)
    await wrapper.vm.$nextTick()

    expect(lightboxImages[0]?.classes()).toContain('opacity-0')
    expect(lightboxImages[1]?.classes()).toContain('opacity-100')
  })

  it('preloads only the first main image and lazily loads subsequent main images', () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })

    const images = wrapper.findAllComponents(ImageStub)
    expect(images[0]?.props()).toMatchObject({ src: '/one.jpg', loading: 'eager', preload: true })
    expect(images[1]?.props()).toMatchObject({ src: '/two.jpg', loading: 'lazy', preload: false })
  })

  it('keeps drag suppression while allowing keyboard activation to open the lightbox', async () => {
    const wrapper = mount(ProductGallery, {
      props: { images: ['/one.jpg', '/two.jpg'], alt: 'Winter glove' },
      global: { stubs },
    })
    const mainImage = wrapper.get('[aria-label="Zoom Winter glove — image 1"]')

    await mainImage.trigger('pointerdown', { clientX: 0, clientY: 0 })
    await mainImage.trigger('click', { detail: 1, clientX: 20, clientY: 0 })
    expect(wrapper.find('[data-test="lightbox"]').exists()).toBe(false)

    await mainImage.trigger('click', { detail: 0 })
    expect(wrapper.find('[data-test="lightbox"]').exists()).toBe(true)
  })
})
