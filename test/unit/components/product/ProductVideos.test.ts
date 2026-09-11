// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ProductVideos from '../../../../components/product/ProductVideos.vue'

const options = { global: { mocks: { $t: (key: string) => key }, stubs: { NuxtImg: true, UIcon: true } } }

describe('ProductVideos', () => {
  it('hides absent media and renders a native player without autoplay or eager video downloads', async () => {
    const wrapper = mount(ProductVideos, { ...options, props: { videos: [] } })
    expect(wrapper.find('section').exists()).toBe(false)
    await wrapper.setProps({ videos: [{ id: '1', title: 'Grip demonstration', coverImage: '', url: 'https://cdn.shopify.com/glove.mp4', mimeType: 'video/mp4' }] })
    expect(wrapper.get('figcaption').text()).toBe('Grip demonstration')
    const video = wrapper.get('video')
    expect(video.attributes('controls')).toBeDefined()
    expect(video.attributes('autoplay')).toBeUndefined()
    expect(video.attributes('preload')).toBe('none')
    expect(video.get('source').attributes('src')).toBe('https://cdn.shopify.com/glove.mp4')
    wrapper.unmount()
  })

  it('loads external players only on request and clears the player when product content changes', async () => {
    const videos = [{ id: '2', title: 'Fit guide', coverImage: '', url: 'https://www.youtube.com/watch?v=abc123', embedUrl: 'https://www.youtube.com/embed/abc123' }]
    const wrapper = mount(ProductVideos, { ...options, props: { videos } })
    expect(wrapper.find('iframe').exists()).toBe(false)
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('iframe').attributes('src')).toBe('https://www.youtube.com/embed/abc123')
    expect(wrapper.get('iframe').attributes('title')).toBe('Fit guide')
    await wrapper.setProps({ videos: [{ ...videos[0]!, title: 'Updated guide' }] })
    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(wrapper.get('button').exists()).toBe(true)
    wrapper.unmount()
  })
})
