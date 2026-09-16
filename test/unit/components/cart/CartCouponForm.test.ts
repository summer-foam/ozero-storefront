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
        UIcon: {
          props: ['name'],
          template: '<i :data-icon="name" />',
        },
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
  it('uses a compact disclosure before showing the promo input', async () => {
    const wrapper = mountCouponForm()
    const toggle = wrapper.get('[data-test="promo-toggle"]')

    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('input').exists()).toBe(false)

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('input').attributes('aria-label')).toBeTruthy()
    expect(wrapper.get('button[type="submit"]').exists()).toBe(true)
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()

    await wrapper.get('input').setValue('SAVE10')
    await wrapper.setProps({ couponCode: 'SAVE10' })
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  it('keeps applied codes removable while the input stays collapsed', async () => {
    const wrapper = mountCouponForm({
      discountCodes: [
        { code: 'SAVE10', applicable: true },
        { code: 'EXPIRED', applicable: false },
      ],
    })

    expect(wrapper.get('[data-test="promo-toggle"]').attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('input').exists()).toBe(false)
    expect(wrapper.text()).toContain('SAVE10')
    expect(wrapper.text()).toContain('EXPIRED')

    const removeButtons = wrapper.findAll('[data-test="promo-remove"]')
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
    await wrapper.get('[data-test="promo-remove"]').trigger('click')

    expect(wrapper.get('input').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-test="promo-remove"]').attributes('disabled')).toBeDefined()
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

    expect(wrapper.get('[data-test="promo-toggle"]').attributes('aria-expanded')).toBe('true')
    expect(wrapper.text()).toContain('SAVE10')
    expect(error.text()).toBe('That code cannot be used.')
    expect(error.attributes('aria-live')).toBe('polite')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe(error.attributes('id'))
  })

  it('collapses the input after a code becomes applicable', async () => {
    const wrapper = mountCouponForm()
    await wrapper.get('[data-test="promo-toggle"]').trigger('click')
    expect(wrapper.find('input').exists()).toBe(true)

    await wrapper.setProps({ discountCodes: [{ code: 'SAVE10', applicable: true }] })

    expect(wrapper.get('[data-test="promo-toggle"]').attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('input').exists()).toBe(false)
    expect(wrapper.text()).toContain('SAVE10')
  })
})
