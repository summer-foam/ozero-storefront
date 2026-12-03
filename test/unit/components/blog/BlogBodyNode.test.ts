// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BlogBodyNode from '~~/components/blog/BlogBodyNode.vue'
import { mapShopifyArticle } from '~~/services/adapters/shopify-blog.adapter'

describe('BlogBodyNode anchors', () => {
  it('renders a real unique target for headings with invalid original IDs', () => {
    const invalidIds = ['with space', 'control\u0001id', 'delete\u007fid', 'c1\u0085id', 'x'.repeat(257)]
    const validBoundaryId = 'x'.repeat(256)
    const article = mapShopifyArticle({
      id: 'article-2', handle: 'invalid-anchors', title: 'Invalid anchors',
      publishedAt: '2026-01-01T00:00:00Z', tags: [],
      contentHtml: invalidIds.map((id, index) => `<h2 id="${id}">Heading ${index}</h2>`).join('')
        + `<h3 id="${validBoundaryId}">Boundary</h3><h3 id="お手入れ">Unicode</h3>`
        + '<span id="article-section-1">Reserved</span><a id="bad id" name="legacy">Legacy</a>'
        + `<img id="${invalidIds[4]}" src="https://cdn.shopify.com/diagram.jpg">`,
    })!
    const wrapper = mount(BlogBodyNode, {
      props: { node: { tag: 'div', children: article.body } },
      global: { stubs: { NuxtImg: { template: '<img>' } } },
    })
    expect(article.contents).toHaveLength(7)
    expect(article.contents.map(item => item.id)).toEqual([
      'article-section-2', 'article-section-3', 'article-section-4', 'article-section-5', 'article-section-6', validBoundaryId, 'お手入れ',
    ])
    for (const item of article.contents) {
      const targets = wrapper.findAll('[id]').filter(element => element.attributes('id') === item.id)
      expect(targets).toHaveLength(1)
      expect(targets[0]?.text()).toBe(item.title)
    }
    expect(wrapper.get('a').attributes('id')).toBe('legacy')
    expect(wrapper.get('img').attributes('id')).toBeUndefined()
    expect(article.body.find(node => node.tag === 'img')?.attrs?.id).toBeUndefined()
    wrapper.unmount()
  })

  it('preserves original anchors and every unique TOC target produced by the adapter', () => {
    const article = mapShopifyArticle({
      id: 'article-1', handle: 'anchor-guide', title: 'Anchor guide',
      publishedAt: '2026-01-01T00:00:00Z', tags: [],
      contentHtml: '<a name="legacy"></a><p id="intro">Intro</p><a href="#legacy">Jump</a><h2 id="care">Care</h2><h2 id="care">Care again</h2><h3>Care again</h3><span id="article-section-2">Reserved</span><img id="diagram" src="https://cdn.shopify.com/diagram.jpg" alt="Diagram">',
    })!
    const wrapper = mount(BlogBodyNode, {
      props: { node: { tag: 'div', children: article.body } },
      global: { stubs: { NuxtImg: { template: '<img>' } } },
    })
    expect(wrapper.find('a#legacy').exists()).toBe(true)
    expect(wrapper.find('a[name]').exists()).toBe(false)
    expect(wrapper.get('a[href="#legacy"]').text()).toBe('Jump')
    expect(wrapper.get('p#intro').text()).toBe('Intro')
    expect(wrapper.get('h2#care').text()).toBe('Care')
    expect(wrapper.find('img#diagram').exists()).toBe(true)
    expect(wrapper.find('span#article-section-2').exists()).toBe(true)
    const ids = wrapper.findAll('[id]').map(element => element.attributes('id'))
    expect(new Set(ids).size).toBe(ids.length)
    for (const item of article.contents) {
      const heading = wrapper.findAll('h2,h3').find(element => element.attributes('id') === item.id)
      expect(heading?.text()).toBe(item.title)
      expect(heading?.attributes('tabindex')).toBe('-1')
    }
    wrapper.unmount()
  })

  it.each(['with space', 'tab\tid', 'control\u0001id', 'delete\u007fid', 'c1\u0085id', 'x'.repeat(257)])('rejects unsafe ID %j without accepting arbitrary attributes', (id) => {
    const wrapper = mount(BlogBodyNode, {
      props: { node: { tag: 'p', attrs: { id, onclick: 'alert(1)', style: 'color:red', innerHTML: '<script>alert(1)</script>' }, children: [{ tag: '#text', text: 'Safe text' }] } },
    })
    expect(wrapper.attributes()).toEqual({})
    expect(wrapper.text()).toBe('Safe text')
    expect(wrapper.find('script').exists()).toBe(false)
    wrapper.unmount()
  })

  it('preserves a bounded Unicode anchor as an attribute', () => {
    const wrapper = mount(BlogBodyNode, { props: { node: { tag: 'span', attrs: { id: 'お手入れ-관리' } } } })
    expect(wrapper.attributes('id')).toBe('お手入れ-관리')
    wrapper.unmount()
  })
})
