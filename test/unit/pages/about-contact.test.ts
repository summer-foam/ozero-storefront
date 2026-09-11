// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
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
    expect(wrapper.find('select#contact-category').exists()).toBe(true)
    expect(wrapper.find('input#contact-subject').attributes('required')).toBeDefined()
    expect(wrapper.find('input#contact-phone').attributes('type')).toBe('tel')
    expect(wrapper.find('input#contact-orderNumber').exists()).toBe(true)
    expect(wrapper.find('input[type="file"]').attributes('accept')).toBe('image/jpeg,image/png,image/webp')
    expect(wrapper.text()).toContain('5 images')
    expect(wrapper.text()).toContain('10 MB')
    expect(wrapper.find('a[href="/policies/privacy"]').exists()).toBe(true)
    expect(wrapper.find('a[href="/policies/terms"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('announces missing fields and focuses the first invalid control', async () => {
    const wrapper = mount(ContactPage, { attachTo: document.body, global: { stubs } })
    await wrapper.find('form').trigger('submit')
    await nextTick()
    expect(wrapper.find('[role="alert"]').text()).toContain('Check the highlighted fields')
    expect(document.activeElement?.id).toBe('contact-name')
    wrapper.unmount()
  })
})
