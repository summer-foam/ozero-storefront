// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TrustBar from '~~/components/sections/TrustBar.vue'

describe('TrustBar', () => {
  it('renders configured trust items and makes linked items navigable', () => {
    const wrapper = mount(TrustBar, {
      props: {
        items: [
          { id: 'shipping', text: 'Free Shipping', icon: 'i-lucide-truck' },
          { id: 'returns', text: 'Free Returns', icon: 'i-lucide-rotate-ccw', to: '/policies/returns' },
        ],
      },
      global: {
        stubs: {
          UIcon: { props: ['name'], template: '<i :data-icon="name" />' },
          NuxtLinkLocale: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        },
      },
    })

    expect(wrapper.text()).toContain('Free Shipping')
    expect(wrapper.get('a').attributes('href')).toBe('/policies/returns')
    expect(wrapper.findAll('[data-icon]')).toHaveLength(2)
  })

  it('renders nothing when no trust items are available', () => {
    const wrapper = mount(TrustBar, { props: { items: [] } })

    expect(wrapper.find('[data-trust-bar]').exists()).toBe(false)
  })
})
