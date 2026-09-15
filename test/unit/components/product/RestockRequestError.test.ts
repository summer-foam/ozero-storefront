// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import RestockRequestError from '../../../../components/product/RestockRequestError.vue'

describe('restock request error', () => {
  it('keeps a pre-modal failure visible and retryable on the product page', async () => {
    const wrapper = mount(RestockRequestError, {
      props: { error: 'Your session changed. Please sign in again.', busy: false },
      global: { stubs: { UButton: { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' } } },
    })

    expect(wrapper.get('[role="alert"]').text()).toContain('Your session changed. Please sign in again.')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('retry')).toEqual([[]])
    await wrapper.setProps({ busy: true })
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
  })
})
