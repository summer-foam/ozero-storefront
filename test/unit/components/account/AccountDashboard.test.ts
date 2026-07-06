// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import AccountDashboard from '~~/components/account/AccountDashboard.vue'
import type { AccountHome, AccountProfile } from '~~/types/account'

const authMocks = vi.hoisted(() => ({
  logout: vi.fn(),
}))

mockNuxtImport('useAuth', () => () => ({
  logout: authMocks.logout,
}))

mockNuxtImport('useCurrency', () => () => ({
  format: (amount: number, currency = 'USD') => `${currency} ${amount.toFixed(2)}`,
}))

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

const home: AccountHome = {
  days: 24,
  orderGroups: [],
  savedProducts: [],
}

function mountDashboard() {
  authMocks.logout.mockReset()

  return mount(AccountDashboard, {
    props: {
      home,
      profile,
    },
    global: {
      stubs: {
        EmptyState: {
          template: '<div><slot name="action" /></div>',
        },
        ProductCard: true,
        UButton: {
          props: ['loading'],
          emits: ['click'],
          template: '<button type="button" :disabled="loading" @click="$emit(\'click\')"><slot /></button>',
        },
      },
    },
  })
}

describe('AccountDashboard', () => {
  it('offers a logout action from the signed-in account card', async () => {
    const wrapper = mountDashboard()
    const logoutButton = wrapper.findAll('button').find(button => button.text().includes('Logout'))

    expect(logoutButton?.exists()).toBe(true)

    await logoutButton?.trigger('click')

    expect(authMocks.logout).toHaveBeenCalledOnce()
  })
})
