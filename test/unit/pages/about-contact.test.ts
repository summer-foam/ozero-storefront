// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AboutPage from '~~/app/pages/about.vue'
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
  it('renders the full About page with local imagery and shopping/blog CTAs', () => {
    const wrapper = mount(AboutPage, {
      global: { stubs },
    })

    expect(wrapper.text()).toContain('Engineered for the cold moments people still choose to move through.')
    expect(wrapper.text()).toContain('Warmth without bulk')
    expect(wrapper.text()).toContain('Shop winter gloves')
    expect(wrapper.text()).toContain('Read the blog')
    expect(wrapper.find('img[src="/generated/about-hero-winter-gloves.png"]').exists()).toBe(true)
    expect(wrapper.find('img[src="/generated/about-craft-glove-testing.png"]').exists()).toBe(true)
  })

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

    for (const id of ['contact-name', 'contact-email', 'contact-subject', 'contact-message', 'contact-company']) {
      expect(wrapper.find(`label[for="${id}"]`).exists()).toBe(true)
      expect(wrapper.find(`#${id}`).exists()).toBe(true)
    }
  })
})
