// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ContactPage from '~~/app/pages/contact.vue'

const stubs = {
  NuxtImg: {
    props: ['src', 'alt'],
    template: '<img :src="src" :alt="alt" />',
  },
  NuxtLink: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  NuxtLinkLocale: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  RouterLink: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  UIcon: {
    props: ['name'],
    template: '<i :data-icon="name" />',
  },
}

describe('about and contact pages', () => {
  it('renders the Contact page with support shortcuts, form fields, and honeypot control', () => {
    const wrapper = mount(ContactPage, {
      global: { stubs },
    })

    expect(wrapper.text()).toContain('How can we help?')
    expect(wrapper.text()).toContain('Order support')
    expect(wrapper.text()).toContain('Product advice')
    expect(wrapper.text()).toContain('Customer Care hours')
    expect(wrapper.find('form[aria-label="Contact customer care"]').exists()).toBe(true)
    expect(wrapper.find('input[name="company"][tabindex="-1"]').exists()).toBe(true)
    expect(wrapper.find('img[src="/generated/contact-support-winter-care.png"]').exists()).toBe(true)
  })
})
