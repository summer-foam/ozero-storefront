// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AccountSettings from '~~/components/account/AccountSettings.vue'
import type { AccountProfile } from '~~/types/account'

const profile: AccountProfile = {
  id: 'customer-1',
  email: 'shopper@example.com',
  firstName: 'OZERO',
  lastName: 'Shopper',
  userName: 'OZERO Shopper',
  displayName: 'OZERO Shopper',
  photo: '',
  company: '',
  tel: '',
  countryRegion: '',
  countryRegionCode: '',
  province: '',
  provinceCode: '',
  city: '',
  address1: '',
  address2: '',
  zip: '',
  birthday: '',
  gender: 0,
  acceptsMarketing: false,
  totalSpent: 0,
  totalOrders: 2,
}

const buttonStub = {
  props: ['disabled', 'label', 'loading'],
  emits: ['click'],
  template: '<button type="button" :disabled="disabled || loading" @click="$emit(\'click\')"><slot>{{ label }}</slot></button>',
}

function mountSettings() {
  return mount(AccountSettings, {
    props: {
      profile,
    },
    global: {
      stubs: {
        UAlert: {
          props: ['title', 'description'],
          template: '<div><strong>{{ title }}</strong><p>{{ description }}</p><slot /></div>',
        },
        UButton: buttonStub,
        Ubutton: buttonStub,
        UIcon: true,
        UModal: {
          props: ['open'],
          emits: ['update:open'],
          methods: {
            close() {
              this.$emit('update:open', false)
            },
          },
          template: '<div v-if="open"><slot name="content" :close="close" /></div>',
        },
      },
    },
  })
}

describe('AccountSettings', () => {
  it('renders account details as read-only rows with edit actions', () => {
    const wrapper = mountSettings()

    expect(wrapper.text()).toContain('Account Details')
    expect(wrapper.text()).toContain('Display Name')
    expect(wrapper.text()).toContain('shopper@example.com')
    expect(wrapper.text()).toContain('Password')
    expect(wrapper.find('#account-name-input').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Edit display name"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Edit email"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Edit password"]').exists()).toBe(true)
  })

  it('opens a name modal and emits a profile update for display name changes', async () => {
    const wrapper = mountSettings()

    await wrapper.find('[aria-label="Edit display name"]').trigger('click')
    await wrapper.find('#account-name-input').setValue('New Display Name')
    await wrapper.find('[data-test="name-form"]').trigger('submit')

    expect(wrapper.emitted('updateProfile')?.[0]?.[0]).toMatchObject({
      userName: 'New Display Name',
      gender: 0,
      birthday: '',
      tel: '',
      countryRegion: '',
      photo: '',
    })
  })

  it('opens email modal with a backend-support notice instead of submitting an unsupported change', async () => {
    const wrapper = mountSettings()

    await wrapper.find('[aria-label="Edit email"]').trigger('click')

    expect(wrapper.text()).toContain('Change your email')
    expect(wrapper.text()).toContain('Email verification changes need a backend endpoint before they can be enabled.')
    expect(wrapper.find('[data-test="send-email-code"]').attributes('disabled')).toBeDefined()
    expect(wrapper.emitted('updateProfile')).toBeUndefined()
  })

  it('uses the password modal to request a passcode and then emit a reset request', async () => {
    const wrapper = mountSettings()

    await wrapper.find('[aria-label="Edit password"]').trigger('click')
    await wrapper.find('[data-test="password-code-form"]').trigger('submit')

    expect(wrapper.emitted('requestPasswordCode')?.[0]).toEqual(['shopper@example.com'])
    expect(wrapper.text()).toContain('Check your inbox')

    await wrapper.find('#password-security-code').setValue('123456')
    await wrapper.find('[data-test="password-code-continue"]').trigger('submit')
    await wrapper.find('#password-new-password').setValue('Password1')
    await wrapper.find('#password-confirm-password').setValue('Password1')
    await wrapper.find('[data-test="password-reset-form"]').trigger('submit')

    expect(wrapper.emitted('resetPassword')?.[0]?.[0]).toEqual({
      email: 'shopper@example.com',
      securityCode: '123456',
      password: 'Password1',
    })
  })
})
