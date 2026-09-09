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
        UButton: {
          template: '<button v-bind="$attrs"><slot /></button>',
        },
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
  it('opens on activation and allows focus restoration without reopening', async () => {
    const { wrapper, ui } = mountHeader()
    const searchInput = wrapper.get('button[aria-label="Search"]')

    searchInput.element.focus()
    await nextTick()
    expect(ui.isSearchOpen).toBe(false)
    await searchInput.trigger('click')
    expect(ui.isSearchOpen).toBe(true)
    expect(document.activeElement).toBe(searchInput.element)
    ui.closeSearch()
    await searchInput.trigger('focus')
    expect(ui.isSearchOpen).toBe(false)
    wrapper.unmount()
  })

  it('exposes an icon button as a dialog trigger without a header input', () => {
    const { wrapper } = mountHeader()
    const searchInput = wrapper.get('button[aria-label="Search"]')

    expect(wrapper.find('input').exists()).toBe(false)
    expect(searchInput.attributes('aria-haspopup')).toBe('dialog')
    expect(searchInput.attributes('aria-expanded')).toBeUndefined()

    wrapper.unmount()
  })
})
