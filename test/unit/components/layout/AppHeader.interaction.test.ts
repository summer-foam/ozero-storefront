// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import AppHeader from '~~/components/layout/AppHeader.vue'
import { useUiStore } from '~~/stores/ui'
import commonMessages from '../../../../i18n/locales/en/common.json'

function mountHeader() {
  const pinia = createPinia()
  const i18n = createI18n({
    legacy: false,
    locale: 'en',
    messages: { en: commonMessages },
  })
  const wrapper = mount(AppHeader, {
    attachTo: document.body,
    global: {
      plugins: [pinia, i18n],
      stubs: {
        NuxtImg: true,
        NuxtLink: true,
        MarketSwitcher: true,
        UButton: true,
        UChip: true,
        UIcon: true,
        UInput: {
          inheritAttrs: false,
          template: '<input v-bind="$attrs">',
        },
        USlideover: true,
      },
    },
  })

  return { wrapper, ui: useUiStore(pinia) }
}

describe('AppHeader desktop search interaction', () => {
  it('opens the shared search modal and releases the header input focus', async () => {
    const { wrapper, ui } = mountHeader()
    const searchInput = wrapper.get('input[aria-label="Search"]')

    searchInput.element.focus()
    await nextTick()

    expect(ui.isSearchOpen).toBe(true)
    expect(document.activeElement).not.toBe(searchInput.element)

    wrapper.unmount()
  })

  it('exposes the header field as a read-only dialog trigger without invalid textbox state', () => {
    const { wrapper } = mountHeader()
    const searchInput = wrapper.get('input[aria-label="Search"]')

    expect(searchInput.attributes('readonly')).toBeDefined()
    expect(searchInput.attributes('aria-haspopup')).toBe('dialog')
    expect(searchInput.attributes('aria-expanded')).toBeUndefined()

    wrapper.unmount()
  })
})
