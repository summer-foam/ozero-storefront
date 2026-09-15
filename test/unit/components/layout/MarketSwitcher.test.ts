// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { describe, expect, it } from 'vitest'
import MarketSwitcher from '~~/components/layout/MarketSwitcher.vue'
import messages from '../../../../i18n/locales/en/common.json'

mockNuxtImport('useCartStore', () => () => ({ checkoutPending: false }))
mockNuxtImport('useMarketSwitch', () => () => ({ switching: ref(false), switchMarket: async () => undefined }))

describe('market selector entry points', () => {
  it('shows the actual country beside the desktop globe and requests a dialog', async () => {
    const wrapper = mount(MarketSwitcher, {
      props: { compact: true },
      global: {
        plugins: [createI18n({ legacy: false, locale: 'en', messages: { en: messages } })],
        stubs: { UButton: { template: '<button><slot /></button>' }, UDropdownMenu: { template: '<div><slot /></div>' }, UIcon: true },
      },
    })
    expect(wrapper.get('button').text()).toContain('US')
    expect(wrapper.get('button').attributes('aria-haspopup')).toBe('dialog')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('open')).toHaveLength(1)
    wrapper.unmount()
  })
})
