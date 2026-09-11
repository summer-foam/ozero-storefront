// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CartCouponForm from '~~/components/cart/CartCouponForm.vue'

function mountCouponForm(overrides: Record<string, unknown> = {}) {
  return mount(CartCouponForm, {
    props: {
      couponCode: '',
      discountCodes: [],
      error: '',
      loading: false,
      ...overrides,
    },
    global: {
      stubs: {
        UInput: {
          inheritAttrs: false,
          props: ['modelValue', 'disabled'],
          emits: ['update:modelValue'],
          template: '<input v-bind="$attrs" :value="modelValue" :disabled="disabled" @input="$emit(\'update:modelValue\', $event.target.value)" />',
        },
        UButton: {
          inheritAttrs: false,
          props: ['loading', 'disabled', 'type'],
          emits: ['click'],
          template: '<button v-bind="$attrs" :type="type || \'button\'" :disabled="disabled || loading" @click="$emit(\'click\', $event)"><slot /></button>',
        },
      },
    },
  })
}

describe('CartCouponForm', () => {
  it('keeps the input and apply action available while listing removable codes', async () => {
    const wrapper = mountCouponForm({
      couponCode: 'SECOND',
      discountCodes: [
        { code: 'SAVE10', applicable: true },
        { code: 'EXPIRED', applicable: false },
      ],
    })

    expect(wrapper.get('input').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('button[type="submit"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('SAVE10')
    expect(wrapper.text()).toContain('EXPIRED')

    const removeButtons = wrapper.findAll('button[type="button"]')
    expect(removeButtons).toHaveLength(2)
    await removeButtons[1]!.trigger('click')
    expect(wrapper.emitted('remove')).toEqual([['EXPIRED']])
  })

  it.each([{ loading: true }, { disabled: true }])('blocks all mutations when unavailable: %o', async (state) => {
    const wrapper = mountCouponForm({
      couponCode: 'SAVE10',
      discountCodes: [{ code: 'OLD', applicable: true }],
      ...state,
    })

    await wrapper.get('form').trigger('submit')
    await wrapper.get('input').setValue('CHANGED')
    await wrapper.get('button[type="button"]').trigger('click')

    expect(wrapper.get('input').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[type="button"]').attributes('disabled')).toBeDefined()
    expect(wrapper.emitted('apply')).toBeUndefined()
    expect(wrapper.emitted('update:coupon-code')).toBeUndefined()
    expect(wrapper.emitted('remove')).toBeUndefined()
  })

  it('associates a visible error with the input while retaining applied codes', () => {
    const wrapper = mountCouponForm({
      discountCodes: [{ code: 'SAVE10', applicable: true }],
      error: 'That code cannot be used.',
    })
    const input = wrapper.get('input')
    const error = wrapper.get('[role="alert"]')

    expect(wrapper.text()).toContain('SAVE10')
    expect(error.text()).toBe('That code cannot be used.')
    expect(error.attributes('aria-live')).toBe('polite')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe(error.attributes('id'))
  })
})
