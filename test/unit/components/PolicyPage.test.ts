// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PolicyPage from '~~/components/ui/PolicyPage.vue'
import ContentStatus from '~~/components/ui/ContentStatus.vue'

const content = { slug: 'shipping', title: 'Shipping Policy', eyebrow: '', description: '', updatedAt: '', sections: [], bodyHtml: '<h2 id="policy-section-1">Delivery</h2><p>Real policy.</p>', contents: [{ slug: 'policy-section-1', title: 'Delivery' }], seo: { title: 'Shipping Policy', description: 'Real policy.' } }
const global = { components: { ContentStatus }, stubs: { NuxtLinkLocale: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }

describe('Shopify policy presentation', () => {
  it('renders API policy HTML with working contents and no fabricated date', () => {
    const wrapper = mount(PolicyPage, { props: { content }, global })
    expect(wrapper.find('#policy-section-1').text()).toBe('Delivery')
    expect(wrapper.find('a[href="#policy-section-1"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Real policy.')
    expect(wrapper.text()).not.toContain('Last updated')
  })

  it('shows updating for missing content and emits retry only for failed requests', async () => {
    const wrapper = mount(PolicyPage, { props: { content: { ...content, bodyHtml: '', contents: [] } }, global })
    expect(wrapper.text()).toContain('Content is being updated')
    await wrapper.setProps({ error: true })
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('Real policy.')
  })

  it('appends site-owned content without replacing the Shopify policy body', () => {
    const wrapper = mount(PolicyPage, {
      props: { content }, global,
      slots: { supplement: '<section>Site privacy supplement</section>' },
    })
    expect(wrapper.find('.policy-prose').element.innerHTML).toBe('<h2 id="policy-section-1">Delivery</h2><p>Real policy.</p>')
    expect(wrapper.find('article').element.lastElementChild?.textContent).toBe('Site privacy supplement')
    wrapper.unmount()
  })
})
