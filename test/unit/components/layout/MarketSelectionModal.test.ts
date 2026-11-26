// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MarketSelectionModal from '~~/components/layout/MarketSelectionModal.vue'
import messages from '../../../../i18n/locales/en/common.json'

const actions = vi.hoisted(() => ({
  switchMarket: vi.fn(),
  retryCurrentMarket: vi.fn(),
  loadMarkets: vi.fn(),
}))
const state = vi.hoisted(() => ({
  countryCode: { value: 'US' },
  locale: { value: 'en' },
  countries: {
    value: [
      { isoCode: 'US', name: 'United States', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
      { isoCode: 'JP', name: 'Japan', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
      { isoCode: 'KR', name: 'South Korea', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
      { isoCode: 'CA', name: 'Canada', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
    ],
  },
}))
mockNuxtImport('useMarketSwitch', () => () => ({ switching: ref(false), switchMarket: actions.switchMarket, retryCurrentMarket: actions.retryCurrentMarket }))
mockNuxtImport('useCartStore', () => () => ({ checkoutPending: false }))
mockNuxtImport('useStorefrontMarket', () => () => ({
  countryCode: state.countryCode,
  locale: state.locale,
  countries: state.countries,
  loadMarkets: actions.loadMarkets,
}))

function setup() {
  const i18n = createI18n({ legacy: false, locale: 'en', messages: { en: messages, ja: messages, ko: messages } })
  const wrapper = mount(MarketSelectionModal, {
    props: { open: true },
    global: {
      plugins: [i18n],
      stubs: {
        UModal: {
          props: ['open'], emits: ['update:open'],
          template: '<section v-if="open" role="dialog" @keydown.esc="$emit(\'update:open\', false)"><button aria-label="Close" @click="$emit(\'update:open\', false)" /><slot name="body"/><slot name="footer"/></section>',
        },
        USelect: {
          props: ['modelValue', 'items'], emits: ['update:modelValue'],
          template: '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><option v-for="item in items" :key="item.value" :value="item.value">{{item.label}}</option></select>',
        },
        UButton: { template: '<button><slot /></button>' },
      },
    },
  })
  const selects = () => wrapper.findAll('select')
  const countrySelect = () => selects()[0]!
  const languageSelect = () => selects()[1]!
  const button = (label: string) => wrapper.findAll('button').find(item => item.text() === label)!
  return { wrapper, i18n, countrySelect, languageSelect, button }
}

beforeEach(() => {
  vi.resetAllMocks()
  state.countryCode.value = 'US'
  state.locale.value = 'en'
  actions.switchMarket.mockResolvedValue({ status: 'switched' })
  actions.retryCurrentMarket.mockResolvedValue({ status: 'switched' })
  actions.loadMarkets.mockResolvedValue({ source: 'shopify', defaultCountryCode: 'US', countries: state.countries.value })
})

describe('country and language confirmation dialog', () => {
  it.each(['cancel', 'close', 'escape'])('discards a draft on %s and resets it to the actual selection on reopen', async close => {
    const { wrapper, countrySelect, languageSelect, button } = setup()
    await countrySelect().setValue('JP')
    await languageSelect().setValue('ja')
    expect(actions.switchMarket).not.toHaveBeenCalled()
    if (close === 'cancel') await button('Cancel').trigger('click')
    else if (close === 'close') await wrapper.get('[aria-label="Close"]').trigger('click')
    else await wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    expect(countrySelect().element.value).toBe('US')
    expect(languageSelect().element.value).toBe('en')
    expect(actions.switchMarket).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('submits decoupled country and language drafts and closes after success', async () => {
    const { wrapper, countrySelect, languageSelect, button } = setup()
    expect(countrySelect().text()).toContain('United States (USD)')
    expect(countrySelect().text()).toContain('Canada (USD)')
    expect(languageSelect().text()).toContain('English')
    expect(languageSelect().text()).toContain('日本語')
    expect(languageSelect().text()).toContain('한국어')
    await countrySelect().setValue('CA')
    await languageSelect().setValue('ko')
    await button('Confirm').trigger('click')
    await flushPromises()
    expect(actions.switchMarket).toHaveBeenCalledExactlyOnceWith({ countryCode: 'CA', locale: 'ko' })
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })

  it('retains the dialog and selected draft after a navigation failure', async () => {
    actions.switchMarket.mockResolvedValue({ status: 'navigation-failed' })
    const { wrapper, countrySelect, languageSelect, button } = setup()
    await countrySelect().setValue('JP')
    await languageSelect().setValue('ja')
    await button('Confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('location could not be changed')
    expect(countrySelect().element.value).toBe('JP')
    expect(languageSelect().element.value).toBe('ja')
    expect(wrapper.emitted('update:open')).toBeUndefined()
    wrapper.unmount()
  })

  it('blocks duplicate confirmation and dismissal until confirmation finishes', async () => {
    let finish!: (value: { status: string }) => void
    actions.switchMarket.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const { wrapper, countrySelect, button } = setup()
    await countrySelect().setValue('JP')
    await button('Confirm').trigger('click')
    await button('Confirm').trigger('click')
    await wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(actions.switchMarket).toHaveBeenCalledOnce()
    expect(wrapper.emitted('update:open')).toBeUndefined()
    finish({ status: 'switched' })
    await flushPromises()
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })

  it('shows the actual selection after partial success and provides a cart-only retry', async () => {
    const { wrapper, countrySelect, languageSelect, button } = setup()
    actions.switchMarket.mockImplementation(async () => {
      state.countryCode.value = 'JP'
      state.locale.value = 'ja'
      return { status: 'cart-sync-failed' }
    })
    await countrySelect().setValue('JP')
    await languageSelect().setValue('ja')
    await button('Confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('location has changed')
    expect(countrySelect().element.value).toBe('JP')
    expect(languageSelect().element.value).toBe('ja')
    expect(wrapper.emitted('update:open')).toBeUndefined()
    await button('Retry cart update').trigger('click')
    await flushPromises()
    expect(actions.retryCurrentMarket).toHaveBeenCalledOnce()
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })
})
