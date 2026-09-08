// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import { describe, expect, it } from 'vitest'
import AnnouncementBar from '~~/components/layout/AnnouncementBar.vue'
import AppFooter from '~~/components/layout/AppFooter.vue'
import AppHeader from '~~/components/layout/AppHeader.vue'
import commonMessages from '../../../../i18n/locales/en/common.json'

function globalOptions() {
  return {
    plugins: [
      createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: commonMessages } }),
    ],
    stubs: {
      NuxtImg: true,
      NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      MarketSwitcher: true,
      UButton: true,
      UChip: true,
      UIcon: true,
      UInput: true,
      USlideover: true,
    },
  }
}

describe('Shopify site chrome components', () => {
  it('renders announcement content supplied by the layout', () => {
    const wrapper = mount(AnnouncementBar, {
      props: {
        items: [{
          id: 'shopify-shipping',
          text: 'Shopify-managed shipping message',
          subText: 'Today only',
          textColor: '',
          cta: null,
        }],
      },
      global: globalOptions(),
    })

    expect(wrapper.text()).toContain('Shopify-managed shipping message')
    expect(wrapper.text()).toContain('Today only')
  })

  it('renders Shopify header links including external destinations', () => {
    const wrapper = mount(AppHeader, {
      props: {
        links: [
          { id: 'shop', label: 'Shop all', to: '/collections/all', external: false, children: [], accent: false },
          { id: 'journal', label: 'Journal', to: 'https://journal.example.com/', external: true, children: [], accent: false },
        ],
      },
      global: globalOptions(),
    })

    expect(wrapper.text()).toContain('Shop all')
    const externalLinks = wrapper.findAll('a[href="https://journal.example.com/"]')
    expect(externalLinks.length).toBeGreaterThan(0)
    expect(externalLinks[0]?.attributes('target')).toBe('_blank')
    wrapper.unmount()
  })

  it('renders Shopify footer groups and links', () => {
    const wrapper = mount(AppFooter, {
      props: {
        groups: [{
          id: 'support',
          title: 'Support',
          links: [{ id: 'warranty', label: 'Warranty', to: '/warranty', external: false, children: [], accent: false }],
        }],
      },
      global: globalOptions(),
    })

    expect(wrapper.text()).toContain('Support')
    expect(wrapper.text()).toContain('Warranty')
    expect(wrapper.get('[to="/warranty"]').exists()).toBe(true)
  })
})
