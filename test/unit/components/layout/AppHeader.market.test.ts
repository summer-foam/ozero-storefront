// @vitest-environment nuxt
import { shallowMount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import { describe, expect, it } from 'vitest'
import AppHeader from '~~/components/layout/AppHeader.vue'
import messages from '../../../../i18n/locales/en/common.json'

describe('mobile location dialog coordination', () => {
  it('waits until the menu leaves before opening the country dialog', async () => {
    const wrapper = shallowMount(AppHeader, {
      props: { links: [] },
      global: {
        plugins: [createPinia(), createI18n({ legacy: false, locale: 'en', messages: { en: messages } })],
        stubs: {
          USlideover: { name: 'USlideover', props: ['open'], emits: ['after:leave'], template: '<aside><slot name="content" :close="() => {}" /><slot name="body" :close="() => {}" /></aside>' },
          MarketSelectionModal: { name: 'MarketSelectionModal', props: ['open', 'returnFocus'], template: '<div />' },
          UButton: { template: '<button><slot /></button>' },
        },
      },
    })
    await wrapper.get('button[aria-label="Open menu"]').trigger('click')
    const menu = wrapper.findComponent({ name: 'USlideover' })
    expect(menu.props('open')).toBe(true)
    const selectors = wrapper.findAllComponents({ name: 'MarketSwitcher' })
    selectors.at(-1)!.vm.$emit('open', new MouseEvent('click'))
    await wrapper.vm.$nextTick()
    expect(menu.props('open')).toBe(false)
    const modal = wrapper.findComponent({ name: 'MarketSelectionModal' })
    expect(modal.props('open')).toBe(false)
    menu.vm.$emit('after:leave')
    await wrapper.vm.$nextTick()
    expect(modal.props('open')).toBe(true)
    expect(modal.props('returnFocus')).toBe(wrapper.get('button[aria-label="Open menu"]').element)
    wrapper.unmount()
  })
})
