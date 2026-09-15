// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MarketSelectionModal from '~~/components/layout/MarketSelectionModal.vue'
import messages from '../../../../i18n/locales/en/common.json'

const actions = vi.hoisted(() => ({ switchMarket: vi.fn(), retryCurrentMarket: vi.fn() }))
mockNuxtImport('useMarketSwitch', () => () => ({ switching: ref(false), ...actions }))
mockNuxtImport('useCartStore', () => () => ({ checkoutPending: false }))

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
  const button = (label: string) => wrapper.findAll('button').find(item => item.text() === label)!
  return { wrapper, i18n, button }
}

beforeEach(() => {
  vi.resetAllMocks()
  actions.switchMarket.mockResolvedValue({ status: 'switched' })
  actions.retryCurrentMarket.mockResolvedValue({ status: 'switched' })
})

describe('country confirmation dialog', () => {
  it.each(['cancel', 'close', 'escape'])('discards a draft on %s and resets it to the actual country on reopen', async close => {
    const { wrapper, button } = setup()
    await wrapper.get('select').setValue('ja')
    expect(actions.switchMarket).not.toHaveBeenCalled()
    if (close === 'cancel') await button('Cancel').trigger('click')
    else if (close === 'close') await wrapper.get('[aria-label="Close"]').trigger('click')
    else await wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    expect(wrapper.get('select').element.value).toBe('en')
    expect(actions.switchMarket).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('submits only the confirmed draft and closes after success', async () => {
    const { wrapper, button } = setup()
    expect(wrapper.get('select').text()).toContain('United States')
    expect(wrapper.get('select').text()).toContain('Japan')
    expect(wrapper.get('select').text()).toContain('South Korea')
    await wrapper.get('select').setValue('ko')
    await button('Confirm').trigger('click')
    await flushPromises()
    expect(actions.switchMarket).toHaveBeenCalledExactlyOnceWith('ko')
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })

  it('retains the dialog and selected draft after a navigation failure', async () => {
    actions.switchMarket.mockResolvedValue({ status: 'navigation-failed' })
    const { wrapper, button } = setup()
    await wrapper.get('select').setValue('ja')
    await button('Confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('location could not be changed')
    expect(wrapper.get('select').element.value).toBe('ja')
    expect(wrapper.emitted('update:open')).toBeUndefined()
    wrapper.unmount()
  })

  it('blocks duplicate confirmation and dismissal until confirmation finishes', async () => {
    let finish!: (value: { status: string }) => void
    actions.switchMarket.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const { wrapper, button } = setup()
    await wrapper.get('select').setValue('ja')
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

  it('shows the actual country after partial success and provides a cart-only retry', async () => {
    const { wrapper, button, i18n } = setup()
    actions.switchMarket.mockImplementation(async () => {
      i18n.global.locale.value = 'ja'
      return { status: 'cart-sync-failed' }
    })
    await wrapper.get('select').setValue('ja')
    await button('Confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('location has changed')
    expect(wrapper.get('select').element.value).toBe('ja')
    expect(wrapper.emitted('update:open')).toBeUndefined()
    await button('Retry cart update').trigger('click')
    await flushPromises()
    expect(actions.retryCurrentMarket).toHaveBeenCalledOnce()
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })
})
